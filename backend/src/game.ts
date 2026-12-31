import { createHash, createHmac, randomBytes, randomInt } from 'node:crypto';
import { AiError, type Ai } from './ai.js';
import type { Db, Queryable, Row } from './db.js';
import { givesAnswer, judge, LIMITS, rank, SOLO, soloTopic, type Task } from './rules.js';

export class GameError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export interface Avatar {
  shape: number;
  color: number;
  eyes: number;
  mouth: number;
  hat: number;
}
export interface Player {
  id: string;
  roomId: string;
  name: string;
}
export interface Settings {
  category?: string;
  rounds?: number;
  roundSeconds?: number;
  /** True when the owner runs the game on screen instead of playing. */
  presenting?: boolean;
  /** Public teams are listed on the home page. Private ones need the code. */
  isPublic?: boolean;
}
export interface Timing {
  revealMs: number;
  /** A player who has not checked in for this long counts as offline. */
  presenceMs: number;
  /** Overrides the round length. Tests only. */
  roundMs?: number;
  /** Overrides the date of the solo game, as YYYY-MM-DD. Tests only. */
  today?: () => string;
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
/** After this long, assume the function running a prompt died, so it cannot hold a round open. */
const PENDING_SECONDS = 90;
const GENERATING_SECONDS = 150;
/** An owner away this long loses the team to someone who is here. Long enough to switch apps and share the link. */
const OWNER_AWAY_SECONDS = 120;
/** How long one count of live players is reused, so a busy home page costs almost no queries. */
const LIVE_CACHE_MS = 5000;
/** Players polling the same room within this window share one set of queries. */
const CACHE_MS = 300;

const newCode = () => Array.from({ length: 6 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('');
const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: SOLO.timeZone }).format(new Date());
/** Teams made before names existed go by their code. */
const teamName = (room: Row): string => room.team_name ?? `Team ${room.code}`;
const isUniqueViolation = (err: unknown) => (err as { code?: string }).code === '23505';

/** SQL for "the round in r is over": time is up, or everyone present has solved it or run out of tries. $2 is presence seconds. */
const ROUND_OVER = `(r.ends_at <= now() or (
  exists (select 1 from attempts a where a.round_id = r.id)
  and not exists (
    select 1 from players p
    where p.room_id = r.room_id and p.removed_at is null
      and p.id is distinct from (select presenter_id from rooms where id = r.room_id)
      and p.last_seen_at > now() - make_interval(secs => $2)
      and not exists (select 1 from attempts a where a.round_id = r.id and a.player_id = p.id and a.solved)
      and (select count(*) from attempts a where a.round_id = r.id and a.player_id = p.id) < ${LIMITS.attemptsPerRound}
  )))`;

/** SQL for "the owner of m has gone, and someone else is here to take over". $2 is presence seconds. */
const OWNER_GONE = `(
  not exists (select 1 from players o where o.id = m.owner_id and o.removed_at is null
    and o.last_seen_at > now() - interval '${OWNER_AWAY_SECONDS} seconds')
  and exists (select 1 from players p where p.room_id = m.id and p.removed_at is null
    and p.last_seen_at > now() - make_interval(secs => $2)))`;

/**
 * Runs every room with no timers and nothing important in memory, so any number of short-lived
 * copies can serve the same game. Deadlines live in Postgres, and whichever request first notices
 * that one has passed moves the room along while holding a lock on it.
 */
export class Game {
  private cache = new Map<string, { at: number; snapshot: Promise<Row> }>();
  private live?: { at: number; now: Promise<{ players: number; rooms: Row[] }> };

  constructor(
    private db: Db,
    private ai: Ai,
    private timing: Timing = { revealMs: 5_000, presenceMs: 15_000 },
    private ttlDays = 7,
  ) {}

  // ---------- joining ----------

  async createRoom(name: string, avatar: Avatar, { isPublic = false, teamName = `${name}’s team` } = {}) {
    await this.purge();
    for (let tries = 0; tries < 5; tries++) {
      const code = newCode();
      try {
        return await this.db.tx(async (q) => {
          const [room] = await q.query('insert into rooms (code, is_public, team_name) values ($1, $2, $3) returning id', [code, isPublic, teamName]);
          const joined = await this.insertPlayer(q, room!.id, name, avatar);
          await q.query('update rooms set owner_id = $2 where id = $1', [room!.id, joined.playerId]);
          return { code, ...joined };
        });
      } catch (err) {
        if (!isUniqueViolation(err)) throw err;
      }
    }
    throw new GameError(503, 'Could not create a team. Try again.');
  }

  /**
   * Opens today's solo game for this device. The seat's token comes from the device's secret and the date,
   * and tokens are unique, so a second call finds the same game, finished or not, instead of a new one.
   */
  async playSolo(name: string, avatar: Avatar, device: string) {
    const day = (this.timing.today ?? today)();
    const token = createHmac('sha256', device).update(day).digest('base64url');
    const find = async () => {
      const [seat] = await this.db.query(
        'select r.code, p.id from players p join rooms r on r.id = p.room_id where p.token_hash = $1',
        [hashToken(token)],
      );
      return seat && { code: seat.code as string, playerId: seat.id as string, token };
    };
    const existing = await find();
    if (existing) return existing;
    await this.purge();
    // Prepared before the seat exists, so an AI failure does not use up anyone's day.
    const tasks = await this.dailyTasks(day);
    for (let tries = 0; tries < 5; tries++) {
      const code = newCode();
      try {
        return await this.db.tx(async (q) => {
          const [room] = await q.query(
            'insert into rooms (code, category, rounds, round_seconds, solo_day) values ($1, $2, $3, $4, $5) returning id, game_no',
            [code, SOLO.category, tasks.length, SOLO.roundSeconds, day],
          );
          const joined = await this.insertPlayer(q, room!.id, name, avatar, token);
          await q.query('update rooms set owner_id = $2 where id = $1', [room!.id, joined.playerId]);
          await this.insertRounds(q, room!.id, room!.game_no, tasks);
          await this.beginRound(q, room!.id, room!.game_no, 1, SOLO.roundSeconds);
          return { code, ...joined };
        });
      } catch (err) {
        if (!isUniqueViolation(err)) throw err;
        const raced = await find(); // Two taps at once: the other one won.
        if (raced) return raced;
      }
    }
    throw new GameError(503, 'Could not start today’s game. Try again.');
  }

  /** Written by the first player of the day and shared by everyone after. */
  private async dailyTasks(day: string): Promise<Task[]> {
    const find = async () => (await this.db.query('select tasks from daily_tasks where day = $1', [day]))[0]?.tasks as Task[] | undefined;
    const ready = await find();
    if (ready) return ready;
    const past = await this.db.query('select tasks from daily_tasks order by day desc limit 60');
    let tasks: Task[];
    try {
      tasks = await this.ai.generate(soloTopic(), SOLO.rounds, past.flatMap((r) => (r.tasks as Task[]).flatMap((t) => [t.answer, ...t.accepted])));
    } catch (err) {
      if (!(err instanceof AiError)) throw err;
      console.error('Could not write today’s solo game:', err.message);
      throw new GameError(503, 'Today’s game is not ready yet. Try again in a minute.');
    }
    await this.db.query('insert into daily_tasks (day, tasks) values ($1, $2) on conflict do nothing', [day, JSON.stringify(tasks)]);
    return (await find())!;
  }

  private async purge() {
    await this.db.query('delete from rooms where created_at < now() - make_interval(secs => $1)', [this.ttlDays * 86_400]);
    await this.db.query('delete from rate_limits where resets_at < now()');
  }

  async lookup(code: string) {
    const room = await this.roomByCode(code);
    return { code, status: room.status as string, teamName: teamName(room) };
  }

  async join(code: string, name: string, avatar: Avatar) {
    const room = await this.roomByCode(code);
    try {
      const joined = await this.insertPlayer(this.db, room.id, name, avatar);
      // Everyone may have left before this player arrived.
      await this.db.query('update rooms set owner_id = $2 where id = $1 and owner_id is null', [room.id, joined.playerId]);
      this.changed(room.id);
      return { code, ...joined };
    } catch (err) {
      if (isUniqueViolation(err)) throw new GameError(409, `Someone in this team is already called ${name}. Pick another name.`);
      throw err;
    }
  }

  private async insertPlayer(q: Queryable, roomId: string, name: string, avatar: Avatar, token = randomBytes(32).toString('base64url')) {
    const [player] = await q.query(
      'insert into players (room_id, name, avatar, token_hash) values ($1, $2, $3, $4) returning id',
      [roomId, name, JSON.stringify(avatar), hashToken(token)],
    );
    return { playerId: player!.id as string, token };
  }

  private async roomByCode(code: string): Promise<Row> {
    const [room] = await this.db.query('select id, code, status, team_name from rooms where code = $1 and solo_day is null', [code]);
    if (!room) throw new GameError(404, 'No team has that code. Check it with whoever shared it.');
    return room;
  }

  /** Checks the token and records that the player is here. */
  async authenticate(code: string, token: string): Promise<Player> {
    const [row] = await this.db.query(
      `select p.id, p.room_id, p.name, p.last_seen_at < now() - make_interval(secs => $3) as stale
       from players p join rooms r on r.id = p.room_id
       where p.token_hash = $1 and r.code = $2 and p.removed_at is null`,
      [hashToken(token), code, this.timing.presenceMs / 4000],
    );
    if (!row) throw new GameError(401, 'You are no longer in this team.');
    if (row.stale) await this.db.query('update players set last_seen_at = now() where id = $1', [row.id]);
    return { id: row.id, roomId: row.room_id, name: row.name };
  }

  // ---------- owner controls ----------

  async updateSettings(player: Player, s: Settings) {
    const rows = await this.db.query(
      `update rooms set category = coalesce($3, category), rounds = coalesce($4, rounds),
         round_seconds = coalesce($5, round_seconds), error = null,
         presenter_id = case when $6::boolean is null then presenter_id when $6 then owner_id end,
         is_public = coalesce($7, is_public)
       where id = $1 and owner_id = $2 and status = 'lobby' returning id`,
      [player.roomId, player.id, s.category ?? null, s.rounds ?? null, s.roundSeconds ?? null, s.presenting ?? null, s.isPublic ?? null],
    );
    if (!rows.length) await this.explain(player, 'Settings are locked while a game is running.');
    this.changed(player.roomId);
  }

  /** Resolves once the first round has begun, or the room is back in the lobby with an error. */
  async start(player: Player) {
    const [alone] = await this.db.query(
      `select 1 as yes from rooms m where m.id = $1 and m.owner_id = $2 and m.presenter_id is not null and m.status = 'lobby'
         and not exists (select 1 from players p where p.room_id = m.id and p.removed_at is null and p.id <> m.presenter_id)`,
      [player.roomId, player.id],
    );
    if (alone) throw new GameError(409, 'You need at least one player to present.');
    const [room] = await this.db.query(
      `update rooms set status = 'generating', generating_at = now(), error = null
       where id = $1 and owner_id = $2 and status = 'lobby' and category <> ''
       returning id, category, rounds, game_no`,
      [player.roomId, player.id],
    );
    if (!room) return this.explain(player, 'Choose a category first, or wait for the current game to finish.');
    this.changed(room.id);
    try {
      const past = await this.db.query('select answer from rounds where room_id = $1', [room.id]);
      const tasks = await this.ai.generate(room.category, room.rounds, past.map((r) => r.answer));
      await this.db.tx(async (q) => {
        const [now] = await q.query('select status, game_no, round_seconds from rooms where id = $1 for update', [room.id]);
        if (now?.status !== 'generating' || now.game_no !== room.game_no) return;
        await q.query('delete from rounds where room_id = $1 and game_no = $2', [room.id, room.game_no]);
        await this.insertRounds(q, room.id, room.game_no, tasks);
        await this.beginRound(q, room.id, room.game_no, 1, now.round_seconds);
      });
    } catch (err) {
      if (!(err instanceof AiError)) console.error('Could not prepare game:', err);
      const message = err instanceof AiError ? err.message : 'Something went wrong while preparing the rounds. Try again.';
      await this.db.query(
        `update rooms set status = 'lobby', error = $3 where id = $1 and game_no = $2 and status = 'generating'`,
        [room.id, room.game_no, message],
      );
    }
    this.changed(room.id);
  }

  private async insertRounds(q: Queryable, roomId: string, gameNo: number, tasks: Task[]) {
    await q.query(
      `insert into rounds (room_id, game_no, number, task, answer, accepted)
       select $1, $2, t.number, t.item->>'question', t.item->>'answer', t.item->'accepted'
       from jsonb_array_elements($3::jsonb) with ordinality as t(item, number)`,
      [roomId, gameNo, JSON.stringify(tasks.map((t) => ({ ...t, accepted: [t.answer, ...t.accepted] })))],
    );
  }

  async endRoundEarly(player: Player) {
    await this.requireOwner(player);
    const rows = await this.db.query(
      `update rounds r set ends_at = now() from rooms m
       where m.id = $1 and m.status = 'playing' and r.room_id = m.id and r.game_no = m.game_no
         and r.number = m.current_round and r.ends_at > now() returning r.id`,
      [player.roomId],
    );
    if (!rows.length) throw new GameError(409, 'There is no round to end.');
    await this.advance(player.roomId);
  }

  async next(player: Player) {
    await this.requireOwner(player);
    await this.advance(player.roomId, true);
  }

  async playAgain(player: Player) {
    const rows = await this.db.query(
      `update rooms set status = 'lobby', current_round = 0, game_no = game_no + 1, next_at = null, error = null
       where id = $1 and owner_id = $2 and status = 'finished' and solo_day is null returning id`,
      [player.roomId, player.id],
    );
    if (!rows.length) await this.explain(player, 'This game cannot be started again.');
    this.changed(player.roomId);
  }

  async remove(player: Player, targetId: string) {
    await this.requireOwner(player);
    if (targetId === player.id) throw new GameError(400, 'Use Leave to leave your own team.');
    const rows = await this.db.query(
      'update players set removed_at = now() where id = $1 and room_id = $2 and removed_at is null returning id',
      [targetId, player.roomId],
    );
    if (!rows.length) throw new GameError(404, 'That player has already left.');
    this.changed(player.roomId);
  }

  async leave(player: Player) {
    await this.db.tx(async (q) => {
      await q.query('select 1 from rooms where id = $1 for update', [player.roomId]);
      await q.query('update players set removed_at = now() where id = $1', [player.id]);
      // Hand the team to someone who is here, or failing that to whoever joined first.
      await q.query(
        `update rooms set owner_id = (
           select id from players where room_id = $1 and removed_at is null
           order by last_seen_at > now() - make_interval(secs => $3) desc, joined_at, id limit 1),
           presenter_id = null -- The new owner may be in the middle of playing.
         where id = $1 and owner_id = $2`,
        [player.roomId, player.id, this.presence],
      );
    });
    this.changed(player.roomId);
  }

  private async requireOwner(player: Player) {
    const [room] = await this.db.query('select owner_id from rooms where id = $1', [player.roomId]);
    if (room?.owner_id !== player.id) throw new GameError(403, 'Only the team owner can do that.');
  }

  /** Turns "the guarded update matched nothing" into the right error. */
  private async explain(player: Player, otherwise: string): Promise<never> {
    await this.requireOwner(player);
    throw new GameError(409, otherwise);
  }

  // ---------- playing ----------

  async submit(player: Player, prompt: string) {
    const round = await this.reserve(player, prompt);
    this.changed(player.roomId);
    let row: Row;
    try {
      const result = await this.ai.answer(prompt);
      const outcome = judge(result.text, round.accepted);
      row = await this.db.tx(async (q) => {
        const [saved] = await q.query(
          `insert into attempts (round_id, player_id, prompt, reply, tokens, outcome, solved)
           values ($1, $2, $3, $4, $5, $6, $7) returning id, prompt, reply, tokens, outcome, solved`,
          [round.id, player.id, prompt, result.text, result.tokens, outcome, outcome === 'solved'],
        );
        await q.query('delete from pending_prompts where round_id = $1 and player_id = $2', [round.id, player.id]);
        return saved!;
      });
    } catch (err) {
      await this.db.query('delete from pending_prompts where round_id = $1 and player_id = $2', [round.id, player.id]);
      if (err instanceof AiError) throw new GameError(503, `${err.message} Nothing was charged.`);
      throw err;
    }
    await this.advance(player.roomId);
    return row;
  }

  /**
   * Accepts a prompt before the AI runs. The pending row keeps the round open until the reply lands,
   * and the shared lock means a round cannot close between the checks and the insert.
   */
  private reserve(player: Player, prompt: string): Promise<{ id: string; accepted: string[] }> {
    return this.db.tx(async (q) => {
      const [round] = await q.query(
        `select r.id, r.accepted, m.presenter_id from rooms m
         join rounds r on r.room_id = m.id and r.game_no = m.game_no and r.number = m.current_round
         where m.id = $1 and m.status = 'playing' and r.ends_at > now() for share of m`,
        [player.roomId],
      );
      if (!round) throw new GameError(409, 'This round is over.');
      if (round.presenter_id === player.id) throw new GameError(403, 'You are presenting this game, so you cannot ask questions.');
      if (givesAnswer(prompt, round.accepted)) {
        throw new GameError(422, 'Your question gives the answer away. Ask for it another way. Nothing was charged.');
      }
      const reserved = await q.query(
        `insert into pending_prompts as w (round_id, player_id) values ($1, $2)
         on conflict (round_id, player_id) do update set started_at = clock_timestamp()
           where w.started_at < now() - make_interval(secs => $3) returning 1 as ok`,
        [round.id, player.id, PENDING_SECONDS],
      );
      if (!reserved.length) throw new GameError(429, 'Your last question is still running.');
      const [used] = await q.query(
        `select count(*)::int as attempts, coalesce(bool_or(solved), false) as solved
         from attempts where round_id = $1 and player_id = $2`,
        [round.id, player.id],
      );
      if (used!.solved) throw new GameError(409, 'You already solved this one.');
      if (used!.attempts >= LIMITS.attemptsPerRound) throw new GameError(409, 'You are out of tries for this round.');
      return { id: round.id, accepted: round.accepted };
    });
  }

  async myAttempts(player: Player) {
    return this.db.query(
      `select a.id, a.prompt, a.reply, a.tokens, a.outcome, a.solved
       from attempts a join rounds r on r.id = a.round_id
       join rooms m on m.id = r.room_id and m.game_no = r.game_no and m.current_round = r.number
       where a.player_id = $1 order by a.created_at`,
      [player.id],
    );
  }

  private async beginRound(q: Queryable, roomId: string, gameNo: number, number: number, seconds: number) {
    await q.query(`update rooms set status = 'playing', current_round = $2, next_at = null where id = $1`, [roomId, number]);
    await q.query(
      `update rounds set started_at = clock_timestamp(), ends_at = clock_timestamp() + make_interval(secs => $4)
       where room_id = $1 and game_no = $2 and number = $3`,
      [roomId, gameNo, number, this.timing.roundMs ? this.timing.roundMs / 1000 : seconds],
    );
  }

  /** Cheap unlocked check, run on every poll: is there a deadline to act on? */
  private async tick(roomId: string) {
    const [room] = await this.db.query(
      `select ${OWNER_GONE} as owner_gone, (
         (m.status = 'playing' and ${ROUND_OVER})
         or (m.status = 'reveal' and m.next_at <= now())
         or (m.status = 'generating' and m.generating_at < now() - interval '${GENERATING_SECONDS} seconds')) as due
       from rooms m
       left join rounds r on r.room_id = m.id and r.game_no = m.game_no and r.number = m.current_round
       where m.id = $1`,
      [roomId, this.presence],
    );
    if (room?.owner_gone) await this.replaceOwner(roomId);
    if (room?.due) await this.advance(roomId);
  }

  /** First come, first served: the team goes to whoever joined earliest among the players who are here. */
  private async replaceOwner(roomId: string) {
    await this.db.query(
      `update rooms m set presenter_id = null, owner_id = (
         select p.id from players p where p.room_id = m.id and p.removed_at is null
           and p.last_seen_at > now() - make_interval(secs => $2)
         order by p.joined_at, p.id limit 1)
       where m.id = $1 and ${OWNER_GONE}`,
      [roomId, this.presence],
    );
  }

  /** Moves a room to its next stage if one is due. Safe to call from anywhere, any number of times. */
  private async advance(roomId: string, skipWait = false) {
    await this.db.tx(async (q) => {
      const [room] = await q.query(
        `select *, next_at <= now() as next_due,
           generating_at < now() - interval '${GENERATING_SECONDS} seconds' as stuck
         from rooms where id = $1 for update`,
        [roomId],
      );
      if (room?.status === 'playing') {
        // Questions sent before the bell still count, so a round stays open while any are running.
        const [round] = await q.query(
          `select r.id from rounds r
           where r.room_id = $1 and r.game_no = $3 and r.number = $4 and ${ROUND_OVER}
             and not exists (select 1 from pending_prompts w
               where w.round_id = r.id and w.started_at > now() - interval '${PENDING_SECONDS} seconds')`,
          [roomId, this.presence, room.game_no, room.current_round],
        );
        if (!round) return;
        await q.query('update rounds set closed_at = now() where id = $1', [round.id]);
        await q.query(
          `update rooms set status = 'reveal', next_at = clock_timestamp() + make_interval(secs => $2) where id = $1`,
          [roomId, this.timing.revealMs / 1000],
        );
      } else if (room?.status === 'reveal' && (skipWait || room.next_due)) {
        const [missed] = room.solo_day
          ? await q.query(
              `select 1 as yes from rounds r where r.room_id = $1 and r.game_no = $2 and r.number = $3
                 and not exists (select 1 from attempts a where a.round_id = r.id and a.solved)`,
              [roomId, room.game_no, room.current_round],
            )
          : [];
        if (!missed && room.current_round < room.rounds) {
          await this.beginRound(q, roomId, room.game_no, room.current_round + 1, room.round_seconds);
        } else {
          await q.query(`update rooms set status = 'finished', next_at = null where id = $1`, [roomId]);
        }
      } else if (room?.status === 'generating' && room.stuck) {
        await q.query(
          `update rooms set status = 'lobby', error = 'Preparing the rounds took too long. Start again.' where id = $1`,
          [roomId],
        );
      }
    });
    this.changed(roomId);
  }

  private get presence() {
    return this.timing.presenceMs / 1000;
  }

  // ---------- state for clients ----------

  /** For the home page: how many people are in a game right now, and the public teams that can be joined. */
  liveNow() {
    if (!this.live || Date.now() - this.live.at > LIVE_CACHE_MS) {
      const now = Promise.all([
        this.db.query('select count(*)::int as n from players where removed_at is null and last_seen_at > now() - make_interval(secs => $1)', [this.presence]),
        this.db.query(
          `select r.code, coalesce(r.team_name, 'Team ' || r.code) as "teamName", r.category, r.status, r.current_round as "currentRound", r.rounds, count(p.id)::int as players,
             o.name as owner, o.avatar
           from rooms r
           join players p on p.room_id = r.id and p.removed_at is null and p.last_seen_at > now() - make_interval(secs => $1)
           join players o on o.id = r.owner_id
           where r.is_public and r.solo_day is null and r.status <> 'finished'
           group by r.id, o.id order by r.status = 'lobby' desc, players desc, r.created_at desc limit 20`,
          [this.presence],
        ),
      ]).then(([count, rooms]) => ({ players: count[0]!.n as number, rooms }));
      this.live = { at: Date.now(), now };
      now.catch(() => (this.live = undefined));
    }
    return this.live.now;
  }

  async state(roomId: string) {
    let entry = this.cache.get(roomId);
    if (!entry || Date.now() - entry.at > CACHE_MS) {
      if (this.cache.size > 500) this.cache.clear();
      entry = { at: Date.now(), snapshot: this.tick(roomId).then(() => this.snapshot(roomId)) };
      this.cache.set(roomId, entry);
      entry.snapshot.catch(() => this.cache.delete(roomId));
    }
    const { builtAt, ...room } = await entry.snapshot;
    return { ...room, now: Math.round(room.now + Date.now() - builtAt) };
  }

  private changed(roomId: string) {
    this.cache.delete(roomId);
  }

  private async snapshot(roomId: string): Promise<Row> {
    // The database clock sets every deadline, so clients are given that clock too.
    const [room] = await this.db.query(
      `select *, (extract(epoch from clock_timestamp()) * 1000)::float8 as now_ms from rooms where id = $1`,
      [roomId],
    );
    if (!room) throw new GameError(404, 'This team no longer exists.');
    const builtAt = Date.now();
    const [players, rounds, replies] = await Promise.all([
      this.db.query(
        `select p.id, p.name, p.avatar, p.last_seen_at > now() - make_interval(secs => $4) as online,
           count(a.id) filter (where a.solved)::int as solved,
           coalesce(sum(a.tokens), 0)::int as tokens,
           count(a.id)::int as attempts,
           coalesce(bool_or(a.solved) filter (where r.number = $3), false) as round_solved,
           coalesce(sum(a.tokens) filter (where r.number = $3), 0)::int as round_tokens,
           (count(a.id) filter (where r.number = $3))::int as round_attempts
         from players p
         left join (attempts a join rounds r on r.id = a.round_id and r.game_no = $2) on a.player_id = p.id
         where p.room_id = $1 and p.removed_at is null
         group by p.id order by p.joined_at, p.id`,
        [roomId, room.game_no, room.current_round, this.presence],
      ),
      this.db.query(
        `select r.number, r.task, r.answer, r.ends_at, r.closed_at,
           (select count(*)::int from attempts a join players p on p.id = a.player_id and p.removed_at is null
             where a.round_id = r.id and a.solved) as solved_by,
           best.name as best_name, best.prompt as best_prompt, best.tokens as best_tokens
         from rounds r
         left join lateral (
           select p.name, a.prompt, a.tokens from attempts a
           join players p on p.id = a.player_id and p.removed_at is null
           where a.round_id = r.id and a.solved order by a.tokens, a.created_at limit 1
         ) best on true
         where r.room_id = $1 and r.game_no = $2 and r.number <= $3 order by r.number`,
        [roomId, room.game_no, room.current_round],
      ),
      this.replies(room),
    ]);
    const open = rounds.find((r) => !r.closed_at);
    const presenter = players.find((p) => p.id === room.presenter_id);
    return {
      builtAt,
      now: room.now_ms,
      code: room.code,
      teamName: teamName(room),
      status: room.status,
      category: room.category,
      rounds: room.rounds,
      roundSeconds: room.round_seconds,
      gameNo: room.game_no,
      currentRound: room.current_round,
      ownerId: room.owner_id,
      isPublic: room.is_public,
      // Runs the game without playing, so never appears among the ranked players.
      presenter: presenter ? { id: presenter.id, name: presenter.name, avatar: presenter.avatar, online: presenter.online } : null,
      // The daily game for one player. A missed round ends it.
      solo: room.solo_day ? { lost: rounds.some((r) => r.closed_at && !r.solved_by) } : null,
      replies,
      error: room.error,
      nextAt: room.next_at ? new Date(room.next_at).getTime() : null,
      players: rank(
        players.filter((p) => p !== presenter).map((p) => ({
          id: p.id,
          name: p.name,
          avatar: p.avatar,
          online: p.online,
          solved: p.solved,
          tokens: p.tokens,
          attempts: p.attempts,
          round: { solved: p.round_solved, tokens: p.round_tokens, attempts: p.round_attempts },
        })),
      ),
      // Players see the answer. The system's own question stays on the server until the round has closed.
      round: open ? { number: open.number, answer: open.answer, endsAt: new Date(open.ends_at).getTime() } : null,
      history: rounds
        .filter((r) => r.closed_at)
        .map((r) => ({
          number: r.number,
          question: r.task,
          answer: r.answer,
          solvedBy: r.solved_by,
          best: r.best_prompt === null ? null : { name: r.best_name, prompt: r.best_prompt, tokens: r.best_tokens },
        })),
    };
  }

  /**
   * What the AI told people in this round. Questions are never included, since a good one could be copied.
   * Solo players are strangers to each other, so they see no names, and only replies that several people got.
   */
  private async replies(room: Row) {
    if (!room.solo_day) {
      return this.db.query(
        `select a.id, p.id as "playerId", p.name, p.avatar, a.reply, a.solved, 1 as people
         from attempts a join players p on p.id = a.player_id and p.removed_at is null join rounds r on r.id = a.round_id
         where r.room_id = $1 and r.game_no = $2 and r.number = $3 order by a.created_at desc limit 50`,
        [room.id, room.game_no, room.current_round],
      );
    }
    return this.db.query(
      `select md5(lower(a.reply)) as id, null as "playerId", null as name, null as avatar,
         min(a.reply) as reply, bool_or(a.solved) as solved, count(distinct a.player_id)::int as people
       from rooms m join rounds r on r.room_id = m.id and r.number = $2 join attempts a on a.round_id = r.id
       where m.solo_day = $1 and m.id <> $3 and a.reply <> ''
       group by lower(a.reply) having count(distinct a.player_id) >= 2 order by people desc, reply limit 20`,
      [room.solo_day, room.current_round, room.id],
    );
  }
}
