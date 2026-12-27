import { attachDatabasePool } from '@vercel/functions';
import pg from 'pg';

export type Row = Record<string, any>;
export interface Queryable {
  query<T extends Row = Row>(sql: string, params?: unknown[]): Promise<T[]>;
}
export interface Db extends Queryable {
  tx<T>(fn: (q: Queryable) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

/** Safe to run again. The probe in openPg looks for the last change, so add new ones after it and update the probe. */
const SCHEMA = `
create table if not exists rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z2-9]{6}$'),
  owner_id uuid,
  status text not null default 'lobby' check (status in ('lobby','generating','playing','reveal','finished')),
  category text not null default '',
  rounds int not null default 5 check (rounds between 3 and 10),
  round_seconds int not null default 120 check (round_seconds between 60 and 600),
  current_round int not null default 0,
  game_no int not null default 1,
  next_at timestamptz,
  error text,
  created_at timestamptz not null default now()
);
create table if not exists players (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references rooms(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 20),
  avatar jsonb not null,
  token_hash text not null unique,
  joined_at timestamptz not null default now(),
  removed_at timestamptz
);
create unique index if not exists players_room_name on players (room_id, lower(name)) where removed_at is null;
create table if not exists rounds (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references rooms(id) on delete cascade,
  game_no int not null,
  number int not null,
  task text not null,
  answer text not null,
  accepted jsonb not null,
  started_at timestamptz,
  ends_at timestamptz,
  closed_at timestamptz,
  unique (room_id, game_no, number)
);
create table if not exists attempts (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references rounds(id) on delete cascade,
  player_id uuid not null references players(id) on delete cascade,
  prompt text not null,
  reply text not null,
  tokens int not null check (tokens >= 0),
  outcome text not null,
  solved boolean not null,
  created_at timestamptz not null default now()
);
create index if not exists attempts_round_player on attempts (round_id, player_id);
create index if not exists attempts_player on attempts (player_id);
create index if not exists rooms_created on rooms (created_at);
alter table players add column if not exists last_seen_at timestamptz not null default now();
alter table rooms add column if not exists generating_at timestamptz;
create table if not exists pending_prompts (
  round_id uuid not null references rounds(id) on delete cascade,
  player_id uuid not null references players(id) on delete cascade,
  started_at timestamptz not null default clock_timestamp(),
  primary key (round_id, player_id)
);
create table if not exists rate_limits (
  key text primary key,
  hits int not null,
  resets_at timestamptz not null
);
alter table rooms add column if not exists presenter_id uuid;
alter table rooms add column if not exists solo_day date;
create index if not exists rooms_solo_day on rooms (solo_day) where solo_day is not null;
create table if not exists daily_tasks (
  day date primary key,
  tasks jsonb not null
);
alter table rooms add column if not exists is_public boolean not null default false;
alter table rooms add column if not exists team_name text;
`;

export async function openDb(url: string): Promise<Db> {
  const db = url.startsWith('pglite:') ? await openPglite(url.slice(7)) : openPg(url);
  return db;
}

async function openPglite(dir: string): Promise<Db> {
  const { PGlite } = await import('@electric-sql/pglite');
  const { mkdirSync } = await import('node:fs');
  const inMemory = dir === '' || dir === 'memory';
  if (!inMemory) mkdirSync(dir, { recursive: true });
  const lite = inMemory ? new PGlite() : new PGlite(dir);
  await lite.exec(SCHEMA);
  return {
    query: async <T extends Row>(sql: string, params?: unknown[]) => (await lite.query<T>(sql, params)).rows,
    tx: (fn) =>
      lite.transaction((t) =>
        fn({ query: async <T extends Row>(sql: string, params?: unknown[]) => (await t.query<T>(sql, params)).rows }),
      ) as Promise<any>,
    close: () => lite.close(),
  };
}

async function openPg(url: string): Promise<Db> {
  const pool = new pg.Pool({ connectionString: url, max: 10, connectionTimeoutMillis: 15_000, idleTimeoutMillis: 10_000 });
  attachDatabasePool(pool); // Closes idle connections before Vercel pauses the function. Does nothing elsewhere.
  // Neon closes idle connections; without a listener that would crash the process.
  pool.on('error', (err) => console.error('Postgres idle connection error:', err.message));
  const { rows } = await pool.query(
    `select exists (select 1 from pg_attribute where attrelid = to_regclass('rooms') and attname = 'team_name') as ready`,
  );
  // One multi-statement query is one transaction, and the lock stops two cold starts from racing.
  if (!rows[0].ready) await pool.query(`select pg_advisory_xact_lock(721104); ${SCHEMA}`);
  return {
    query: async <T extends Row>(sql: string, params?: unknown[]) => (await pool.query(sql, params)).rows as T[],
    tx: async (fn) => {
      const client = await pool.connect();
      try {
        await client.query('begin');
        const result = await fn({
          query: async <T extends Row>(sql: string, params?: unknown[]) => (await client.query(sql, params)).rows as T[],
        });
        await client.query('commit');
        return result;
      } catch (err) {
        await client.query('rollback').catch(() => {});
        throw err;
      } finally {
        client.release();
      }
    },
    close: () => pool.end(),
  };
}
