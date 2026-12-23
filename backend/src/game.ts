import { createHash, randomBytes, randomInt } from 'node:crypto';
import { AiError, type Ai } from './ai.js';
import type { Db, Row } from './db.js';
import { givesAnswer, judge, LIMITS, rank } from './rules.js';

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
}
export interface Events {
  room(roomId: string, snapshot: unknown): void;
  removed(playerId: string): void;
}
export interface Timing {
  revealMs: number;
  /** How long a dropped connection still counts as present. */
  graceMs: number;
  /** Overrides the round length. Tests only. */
  roundMs?: number;
}

interface LiveRound {
  id: string;
  endsAt: number;
  accepted: string[];
  closing: boolean;
  inflight: Map<string, Promise<unknown>>;
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const BROADCAST_MS = 80;

const newCode = () => Array.from({ length: 6 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('');
const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
const isUniqueViolation = (err: unknown) => (err as { code?: string }).code === '23505';

/**
 * Runs every room. Postgres holds the record; this process holds the timers and in-flight prompts,
 * so run exactly one instance. After a restart, recover() rebuilds the timers from the database.
 */
export class Game {
  private live = new Map<string, LiveRound>();
  private timers = new Map<string, NodeJS.Timeout>();
  private broadcasts = new Map<string, NodeJS.Timeout>();
  private locks = new Map<string, Promise<unknown>>();
  private sockets = new Map<string, number>();
  private leaving = new Map<string, NodeJS.Timeout>();
  private stopped = false;

  constructor(
    private db: Db,
    private ai: Ai,
    private events: Events,
    private timing: Timing = { revealMs: 20_000, graceMs: 8_000 },
  ) {}

  // ---------- joining ----------

  async createRoom(name: string, avatar: Avatar) {
    for (let tries = 0; tries < 5; tries++) {
      const code = newCode();
      try {
        return await this.db.tx(async (q) => {
          const [room] = await q.query('insert into rooms (code) values ($1) returning id', [code]);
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

  async lookup(code: string) {
    const room = await this.roomByCode(code);
    return { code, status: room.status as string };
  }

  async join(code: string, name: string, avatar: Avatar) {
    const room = await this.roomByCode(code);
    try {
      const joined = await this.insertPlayer(this.db, room.id, name, avatar);
      // Everyone may have left before this player arrived.
      await this.db.query("update rooms set owner_id = $2 where id = $1 and owner_id is null", [room.id, joined.playerId]);
      this.changed(room.id);
      return { code, ...joined };
    } catch (err) {
      if (isUniqueViolation(err)) throw new GameError(409, `Someone in this team is already called ${name}. Pick another name.`);
      throw err;
    }
  }

  private async insertPlayer(q: Pick<Db, 'query'>, roomId: string, name: string, avatar: Avatar) {
    const token = randomBytes(32).toString('base64url');
    const [player] = await q.query(
      'insert into players (room_id, name, avatar, token_hash) values ($1, $2, $3, $4) returning id',
      [roomId, name, JSON.stringify(avatar), hashToken(token)],
    );
    return { playerId: player!.id as string, token };
  }

  private async roomByCode(code: string): Promise<Row> {
    const [room] = await this.db.query('select id, status from rooms where code = $1', [code]);
    if (!room) throw new GameError(404, 'No team has that code. Check it with whoever shared it.');
    return room;
  }

  async authenticate(code: string, token: string): Promise<Player> {
    const [row] = await this.db.query(
      `select p.id, p.room_id, p.name from players p join rooms r on r.id = p.room_id
       where p.token_hash = $1 and r.code = $2 and p.removed_at is null`,
      [hashToken(token), code],
    );
    if (!row) throw new GameError(401, 'You are no longer in this team.');
    return { id: row.id, roomId: row.room_id, name: row.name };
  }

  // ---------- presence ----------

  connected(player: Player) {
    this.sockets.set(player.id, (this.sockets.get(player.id) ?? 0) + 1);
    clearTimeout(this.leaving.get(player.id));
    this.leaving.delete(player.id);
    this.changed(player.roomId);
  }

  disconnected(player: Player) {
    const left = (this.sockets.get(player.id) ?? 1) - 1;
    if (left > 0) {
      this.sockets.set(player.id, left);
      return;
    }
    this.sockets.delete(player.id);
    if (this.stopped) return;
    clearTimeout(this.leaving.get(player.id));
    this.leaving.set(
      player.id,
      setTimeout(() => {
        this.leaving.delete(player.id);
        this.changed(player.roomId);
        this.background(this.endIfEveryoneDone(player.roomId));
      }, this.timing.graceMs),
    );
  }

  private online = (playerId: string) => this.sockets.has(playerId) || this.leaving.has(playerId);

  // ---------- owner controls ----------

  async updateSettings(player: Player, s: Settings) {
    const rows = await this.db.query(
      `update rooms set category = coalesce($3, category), rounds = coalesce($4, rounds),
         round_seconds = coalesce($5, round_seconds), error = null
       where id = $1 and owner_id = $2 and status = 'lobby' returning id`,
      [player.roomId, player.id, s.category ?? null, s.rounds ?? null, s.roundSeconds ?? null],
    );
    if (!rows.length) await this.explain(player, 'Settings are locked while a game is running.');
    this.changed(player.roomId);
  }

  async start(player: Player) {
    const [room] = await this.db.query(
      `update rooms set status = 'generating', error = null
       where id = $1 and owner_id = $2 and status = 'lobby' and category <> ''
       returning id, category, rounds, game_no`,
      [player.roomId, player.id],
    );
    if (!room) return this.explain(player, 'Choose a category first, or wait for the current game to finish.');
    this.changed(room.id);
    this.background(this.prepare(room));
  }

  private async prepare(room: Row) {
    try {
      const past = await this.db.query('select answer from rounds where room_id = $1', [room.id]);
      const tasks = await this.ai.generate(room.category, room.rounds, past.map((r) => r.answer));
      await this.db.tx(async (q) => {
        await q.query('delete from rounds where room_id = $1 and game_no = $2', [room.id, room.game_no]);
        for (const [i, t] of tasks.entries()) {
          await q.query(
            'insert into rounds (room_id, game_no, number, task, answer, accepted) values ($1, $2, $3, $4, $5, $6)',
            [room.id, room.game_no, i + 1, t.question, t.answer, JSON.stringify([t.answer, ...t.accepted])],
          );
        }
      });
      await this.lock(room.id, () => this.beginRound(room.id, 1));
    } catch (err) {
      if (!(err instanceof AiError)) console.error('Could not prepare game:', err);
      const message = err instanceof AiError ? err.message : 'Something went wrong while preparing the rounds. Try again.';
      await this.db.query(`update rooms set status = 'lobby', error = $2 where id = $1 and status = 'generating'`, [
        room.id,
        message,
      ]);
      this.changed(room.id);
    }
  }

  async endRoundEarly(player: Player) {
    await this.requireOwner(player);
    const round = this.live.get(player.roomId);
    if (!round) throw new GameError(409, 'There is no round to end.');
    await this.endRound(player.roomId, round.id);
  }

  async next(player: Player) {
    await this.requireOwner(player);
    await this.advance(player.roomId);
  }

  async playAgain(player: Player) {
    const rows = await this.db.query(
      `update rooms set status = 'lobby', current_round = 0, game_no = game_no + 1, next_at = null, error = null
       where id = $1 and owner_id = $2 and status = 'finished' returning id`,
      [player.roomId, player.id],
    );
    if (!rows.length) await this.explain(player, 'The current game has not finished yet.');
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
    this.departed(player.roomId, targetId);
  }

  async leave(player: Player) {
    await this.db.tx(async (q) => {
      await q.query('update players set removed_at = now() where id = $1', [player.id]);
      const others = await q.query(
        'select id from players where room_id = $1 and removed_at is null order by joined_at, id',
        [player.roomId],
      );
      const heir = others.find((p) => this.online(p.id)) ?? others[0];
      await q.query('update rooms set owner_id = $3 where id = $1 and owner_id = $2', [
        player.roomId,
        player.id,
        heir?.id ?? null,
      ]);
    });
    this.departed(player.roomId, player.id);
  }

  private departed(roomId: string, playerId: string) {
    this.events.removed(playerId);
    this.changed(roomId);
    this.background(this.endIfEveryoneDone(roomId));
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
    const round = this.live.get(player.roomId);
    if (!round || round.closing || Date.now() >= round.endsAt) throw new GameError(409, 'This round is over.');
    if (round.inflight.has(player.id)) throw new GameError(429, 'Your last prompt is still running.');
    if (givesAnswer(prompt, round.accepted)) {
      throw new GameError(422, 'Your question gives the answer away. Ask for it another way. Nothing was charged.');
    }
    // Registered before any await, so a round cannot close underneath an accepted prompt.
    const work = this.runAttempt(player, round, prompt);
    round.inflight.set(player.id, work);
    try {
      return await work;
    } finally {
      round.inflight.delete(player.id);
      this.changed(player.roomId);
      this.background(this.endIfEveryoneDone(player.roomId));
    }
  }

  private async runAttempt(player: Player, round: LiveRound, prompt: string) {
    const [used] = await this.db.query(
      `select count(*)::int as attempts, coalesce(bool_or(solved), false) as solved
       from attempts where round_id = $1 and player_id = $2`,
      [round.id, player.id],
    );
    if (used!.solved) throw new GameError(409, 'You already solved this one.');
    if (used!.attempts >= LIMITS.attemptsPerRound) throw new GameError(409, 'You are out of attempts for this round.');

    let result;
    try {
      result = await this.ai.answer(prompt);
    } catch (err) {
      if (err instanceof AiError) throw new GameError(503, `${err.message} Nothing was charged.`);
      throw err;
    }
    const outcome = judge(result.text, round.accepted);
    const [row] = await this.db.query(
      `insert into attempts (round_id, player_id, prompt, reply, tokens, outcome, solved)
       values ($1, $2, $3, $4, $5, $6, $7) returning id, prompt, reply, tokens, outcome, solved`,
      [round.id, player.id, prompt, result.text, result.tokens, outcome, outcome === 'solved'],
    );
    return row!;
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

  private async beginRound(roomId: string, number: number) {
    const [round] = await this.db.tx(async (q) => {
      const [room] = await q.query(
        `update rooms set status = 'playing', current_round = $2, next_at = null
         where id = $1 returning game_no, round_seconds`,
        [roomId, number],
      );
      const now = Date.now();
      const length = this.timing.roundMs ?? room!.round_seconds * 1000;
      return q.query(
        `update rounds set started_at = $4, ends_at = $5
         where room_id = $1 and game_no = $2 and number = $3 returning *`,
        [roomId, room!.game_no, number, new Date(now), new Date(now + length)],
      );
    });
    this.watchRound(roomId, round!);
    this.changed(roomId);
  }

  private watchRound(roomId: string, round: Row) {
    const endsAt = new Date(round.ends_at).getTime();
    this.live.set(roomId, {
      id: round.id,
      endsAt,
      accepted: round.accepted,
      closing: false,
      inflight: new Map(),
    });
    this.schedule(roomId, endsAt, () => this.endRound(roomId, round.id));
  }

  private async endIfEveryoneDone(roomId: string) {
    const round = this.live.get(roomId);
    if (!round || round.closing || round.inflight.size) return;
    const players = await this.db.query(
      `select p.id, count(a.id)::int as attempts, coalesce(bool_or(a.solved), false) as solved
       from players p left join attempts a on a.player_id = p.id and a.round_id = $2
       where p.room_id = $1 and p.removed_at is null group by p.id`,
      [roomId, round.id],
    );
    const present = players.filter((p) => this.online(p.id));
    if (present.length && present.every((p) => p.solved || p.attempts >= LIMITS.attemptsPerRound)) {
      await this.endRound(roomId, round.id);
    }
  }

  private async endRound(roomId: string, roundId: string) {
    const round = this.live.get(roomId);
    if (!round || round.id !== roundId || round.closing) return;
    round.closing = true;
    // Prompts sent before the bell still count, so wait for their replies.
    await Promise.allSettled(round.inflight.values());
    await this.lock(roomId, async () => {
      const nextAt = Date.now() + this.timing.revealMs;
      await this.db.tx(async (q) => {
        await q.query('update rounds set closed_at = now() where id = $1', [roundId]);
        await q.query(`update rooms set status = 'reveal', next_at = $2 where id = $1`, [roomId, new Date(nextAt)]);
      });
      this.live.delete(roomId);
      this.schedule(roomId, nextAt, () => this.advance(roomId));
      this.changed(roomId);
    });
  }

  private advance(roomId: string) {
    return this.lock(roomId, async () => {
      const [room] = await this.db.query('select status, current_round, rounds from rooms where id = $1', [roomId]);
      if (room?.status !== 'reveal') return;
      clearTimeout(this.timers.get(roomId));
      if (room.current_round < room.rounds) return this.beginRound(roomId, room.current_round + 1);
      await this.db.query(`update rooms set status = 'finished', next_at = null where id = $1`, [roomId]);
      this.changed(roomId);
    });
  }

  // ---------- state for clients ----------

  async snapshot(roomId: string) {
    const [room] = await this.db.query('select * from rooms where id = $1', [roomId]);
    if (!room) throw new GameError(404, 'This team no longer exists.');
    const [players, rounds] = await Promise.all([
      this.db.query(
        `select p.id, p.name, p.avatar,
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
        [roomId, room.game_no, room.current_round],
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
         where r.room_id = $1 and r.game_no = $2 and r.started_at is not null order by r.number`,
        [roomId, room.game_no],
      ),
    ]);
    const open = rounds.find((r) => !r.closed_at);
    return {
      now: Date.now(),
      code: room.code,
      status: room.status,
      category: room.category,
      rounds: room.rounds,
      roundSeconds: room.round_seconds,
      gameNo: room.game_no,
      currentRound: room.current_round,
      ownerId: room.owner_id,
      error: room.error,
      nextAt: room.next_at ? new Date(room.next_at).getTime() : null,
      players: rank(
        players.map((p) => ({
          id: p.id,
          name: p.name,
          avatar: p.avatar,
          online: this.online(p.id),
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

  /** Coalesces bursts so a busy room sends one snapshot instead of dozens. */
  private changed(roomId: string) {
    if (this.stopped || this.broadcasts.has(roomId)) return;
    this.broadcasts.set(
      roomId,
      setTimeout(() => {
        this.broadcasts.delete(roomId);
        this.background(this.snapshot(roomId).then((s) => this.events.room(roomId, s)));
      }, BROADCAST_MS),
    );
  }

  // ---------- lifecycle ----------

  async recover() {
    await this.db.query(
      `update rooms set status = 'lobby', error = 'The server restarted while preparing the rounds. Start again.' where status = 'generating'`,
    );
    const rounds = await this.db.query(
      `select r.* from rounds r join rooms m on m.id = r.room_id and m.game_no = r.game_no and m.current_round = r.number
       where m.status = 'playing'`,
    );
    for (const round of rounds) this.watchRound(round.room_id, round);
    for (const room of await this.db.query(`select id, next_at from rooms where status = 'reveal'`)) {
      this.schedule(room.id, new Date(room.next_at).getTime(), () => this.advance(room.id));
    }
  }

  async purge(days: number) {
    await this.db.query(`delete from rooms where created_at < now() - make_interval(secs => $1)`, [days * 86_400]);
  }

  stop() {
    this.stopped = true;
    for (const map of [this.timers, this.broadcasts, this.leaving]) {
      for (const timer of map.values()) clearTimeout(timer);
      map.clear();
    }
  }

  private schedule(roomId: string, at: number, fn: () => Promise<unknown>) {
    clearTimeout(this.timers.get(roomId));
    if (this.stopped) return;
    this.timers.set(
      roomId,
      setTimeout(() => {
        this.timers.delete(roomId);
        this.background(fn());
      }, Math.max(0, at - Date.now())),
    );
  }

  private lock<T>(roomId: string, fn: () => Promise<T>): Promise<T> {
    const run = (this.locks.get(roomId) ?? Promise.resolve()).then(fn, fn);
    const settled = run.catch(() => {});
    this.locks.set(roomId, settled);
    void settled.then(() => {
      if (this.locks.get(roomId) === settled) this.locks.delete(roomId);
    });
    return run;
  }

  private background(work: Promise<unknown>) {
    work.catch((err) => {
      if (!this.stopped) console.error('Background task failed:', err);
    });
  }
}
