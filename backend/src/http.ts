import { createHash } from 'node:crypto';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import { ipKeyGenerator, rateLimit, type Options, type Store } from 'express-rate-limit';
import helmet from 'helmet';
import { z } from 'zod';
import type { Ai } from './ai.js';
import type { Db } from './db.js';
import { Game, GameError, type Player, type Timing } from './game.js';
import { LIMITS, shownPlayers } from './rules.js';

export interface AppOptions {
  db: Db;
  ai: Ai;
  webOrigin: string[];
  trustProxy?: number;
  timing?: Timing;
  ttlDays?: number;
  /** Shown in the UI so nobody mistakes the demo AI for Gemini. */
  demo?: boolean;
  /** Added to the real player count on the home page. */
  liveCountBase?: number;
}

// Control characters and text-direction overrides can disguise a name on the scoreboard.
const cleanText = (max: number) =>
  z
    .string()
    .max(500)
    .transform((v) => v.replace(/[\p{Cc}\u202a-\u202e\u2066-\u2069]/gu, ' ').replace(/\s+/g, ' ').trim())
    .pipe(z.string().max(max).regex(/[\p{L}\p{N}\p{S}\p{P}]/u, 'cannot be empty'));

const option = (count: number) => z.number().int().min(0).max(count - 1);
const avatar = z.strictObject({ shape: option(6), color: option(8), eyes: option(6), mouth: option(6), hat: option(8) });
const profile = z.strictObject({ name: cleanText(LIMITS.nameChars), avatar });
const newRoom = profile.extend({ isPublic: z.boolean().optional(), teamName: cleanText(LIMITS.teamNameChars).optional() });
const solo = profile.extend({ device: z.string().regex(/^[\w-]{43}$/) });
const settings = z.strictObject({
  category: cleanText(LIMITS.categoryChars).optional(),
  rounds: z.number().int().min(LIMITS.minRounds).max(LIMITS.maxRounds).optional(),
  roundSeconds: z.number().int().min(LIMITS.minSeconds).max(LIMITS.maxSeconds).multipleOf(30).optional(),
  presenting: z.boolean().optional(),
  isPublic: z.boolean().optional(),
});
const attempt = z.strictObject({ prompt: cleanText(LIMITS.promptChars) });
const codeSchema = z.string().trim().toUpperCase().regex(/^[A-Z2-9]{6}$/);

/** Counts in Postgres, so the limit holds across every copy of the app Vercel starts. */
class SharedStore implements Store {
  localKeys = false;
  private windowMs = 60_000;
  constructor(
    private db: Db,
    public prefix: string,
  ) {}
  init(options: Options) {
    this.windowMs = options.windowMs;
  }
  private key = (key: string) => createHash('sha256').update(`${this.prefix}:${key}`).digest('base64url');
  async increment(key: string) {
    const [row] = await this.db.query(
      `insert into rate_limits as l (key, hits, resets_at) values ($1, 1, now() + make_interval(secs => $2))
       on conflict (key) do update set
         hits = case when l.resets_at <= now() then 1 else l.hits + 1 end,
         resets_at = case when l.resets_at <= now() then excluded.resets_at else l.resets_at end
       returning hits, resets_at`,
      [this.key(key), this.windowMs / 1000],
    );
    return { totalHits: row!.hits as number, resetTime: new Date(row!.resets_at) };
  }
  async decrement(key: string) {
    await this.db.query('update rate_limits set hits = greatest(hits - 1, 0) where key = $1', [this.key(key)]);
  }
  async resetKey(key: string) {
    await this.db.query('delete from rate_limits where key = $1', [this.key(key)]);
  }
}

function parse<T extends z.ZodType>(schema: T, input: unknown): z.infer<T> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  const issue = result.error.issues[0]!;
  throw new GameError(400, `Check ${issue.path.join('.') || 'the request'}: ${issue.message}`);
}

function parseCode(input: unknown): string {
  const result = codeSchema.safeParse(input);
  if (!result.success) throw new GameError(404, 'Team codes are 6 letters and numbers.');
  return result.data;
}

export function buildApp({ db, ai, webOrigin, trustProxy = 0, timing, ttlDays, demo = false, liveCountBase = 0 }: AppOptions) {
  const app = express();
  const game = new Game(db, ai, timing, ttlDays);

  app.set('trust proxy', trustProxy);
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: webOrigin, methods: ['GET', 'POST', 'PATCH', 'DELETE'], maxAge: 600 }));
  app.use(express.json({ limit: '10kb' }));

  const limit = (options: Parameters<typeof rateLimit>[0]) =>
    rateLimit({
      windowMs: 60_000,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      message: { error: 'Too many tries. Wait a minute and try again.' },
      ...options,
    });
  const createLimit = limit({ limit: 20, windowMs: 10 * 60_000, store: new SharedStore(db, 'create') });
  // Higher than for teams, because a whole class may play its daily game from one network.
  const soloLimit = limit({ limit: 100, windowMs: 10 * 60_000, store: new SharedStore(db, 'solo') });
  // Only misses count, so a whole class on one network can join while code guessing is still blocked.
  const guessLimit = limit({ limit: 30, skipSuccessfulRequests: true, store: new SharedStore(db, 'guess') });
  const joinLimit = limit({ limit: 300 });
  const badTokenLimit = limit({
    limit: 60,
    skipSuccessfulRequests: true,
    requestWasSuccessful: (_req, res) => res.statusCode !== 401,
  });
  const playerLimit = limit({
    limit: 200,
    keyGenerator: (req) =>
      req.headers.authorization
        ? createHash('sha256').update(req.headers.authorization).digest('base64')
        : ipKeyGenerator(req.ip ?? ''),
  });

  // No database query here: hosts poll this constantly, which would stop Neon from ever sleeping.
  // The caller's own address shows whether TRUST_PROXY is right for this host.
  app.get('/api/health', (req, res) => {
    res.json({ ok: true, demo, yourIp: req.ip });
  });

  const liveLimit = limit({ limit: 300 });
  app.get('/api/live', liveLimit, async (_req, res) => {
    const { players, rooms } = await game.liveNow();
    res.set('Cache-Control', 'no-store').json({ players: shownPlayers(players, liveCountBase), rooms });
  });

  app.post('/api/rooms', createLimit, async (req, res) => {
    const { name, avatar, ...team } = parse(newRoom, req.body);
    res.status(201).json(await game.createRoom(name, avatar, team));
  });
  app.post('/api/solo', soloLimit, async (req, res) => {
    const { name, avatar, device } = parse(solo, req.body);
    res.json(await game.playSolo(name, avatar, device));
  });
  app.get('/api/rooms/:code', guessLimit, async (req, res) => {
    res.json(await game.lookup(parseCode(req.params.code)));
  });
  app.post('/api/rooms/:code/players', joinLimit, guessLimit, async (req, res) => {
    const code = parseCode(req.params.code);
    const { name, avatar } = parse(profile, req.body);
    res.status(201).json(await game.join(code, name, avatar));
  });

  const team = express.Router({ mergeParams: true });
  app.use('/api/rooms/:code', badTokenLimit, playerLimit, team);
  team.use(async (req: Request<{ code?: string }>, res, next) => {
    const token = /^Bearer ([\w-]{43})$/.exec(req.headers.authorization ?? '')?.[1];
    if (!token) throw new GameError(401, 'Join the team first.');
    res.locals.player = await game.authenticate(parseCode(req.params.code), token);
    next();
  });
  const me = (res: Response) => res.locals.player as Player;

  // Every player's screen asks for this about once a second. It also moves the game along when time is up.
  team.get('/state', async (_req, res) => {
    const room = await game.state(me(res).roomId);
    const attempts = await game.myAttempts(me(res));
    res.set('Cache-Control', 'no-store').json({ room, attempts, demo });
  });
  team.patch('/settings', async (req, res) => {
    await game.updateSettings(me(res), parse(settings, req.body));
    res.json({ ok: true });
  });
  team.post('/start', async (_req, res) => {
    await game.start(me(res));
    res.status(202).json({ ok: true });
  });
  team.post('/attempts', async (req, res) => {
    res.status(201).json(await game.submit(me(res), parse(attempt, req.body).prompt));
  });
  team.post('/end-round', async (_req, res) => {
    await game.endRoundEarly(me(res));
    res.json({ ok: true });
  });
  team.post('/next', async (_req, res) => {
    await game.next(me(res));
    res.json({ ok: true });
  });
  team.post('/play-again', async (_req, res) => {
    await game.playAgain(me(res));
    res.json({ ok: true });
  });
  team.post('/leave', async (_req, res) => {
    await game.leave(me(res));
    res.json({ ok: true });
  });
  team.delete('/players/:playerId', async (req, res) => {
    await game.remove(me(res), parse(z.uuid(), req.params.playerId));
    res.json({ ok: true });
  });

  app.use((_req, res) => void res.status(404).json({ error: 'Not found' }));
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof GameError) return void res.status(err.status).json({ error: err.message });
    const status = (err as { status?: number }).status;
    if (status && status >= 400 && status < 500) return void res.status(status).json({ error: 'Bad request' });
    console.error(err);
    res.status(500).json({ error: 'Something went wrong on our side. Try again.' });
  });

  return app;
}
