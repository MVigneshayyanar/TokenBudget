import type { AddressInfo } from 'node:net';
import { io, type Socket } from 'socket.io-client';
import { MockAi, type Ai } from '../src/ai.js';
import { openDb, type Db } from '../src/db.js';
import type { Timing } from '../src/game.js';
import { buildServer } from '../src/server.js';

export const ORIGIN = 'http://localhost:3000';
export const avatar = { shape: 0, color: 1, eyes: 2, mouth: 3, hat: 4 };

export interface Seat {
  code: string;
  playerId: string;
  token: string;
}

export async function setup(options: { ai?: Ai; timing?: Partial<Timing>; db?: Db } = {}) {
  const db = options.db ?? (await openDb(process.env.TEST_DATABASE_URL ?? 'pglite:memory'));
  const server = buildServer({
    db,
    ai: options.ai ?? new MockAi(5),
    webOrigin: [ORIGIN],
    timing: { revealMs: 60_000, graceMs: 50, ...options.timing },
  });
  await new Promise<void>((r) => server.http.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${(server.http.address() as AddressInfo).port}`;
  const sockets: Socket[] = [];

  async function call(method: string, path: string, body?: unknown, token?: string) {
    const res = await fetch(`${base}/api${path}`, {
      method,
      headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: res.status, body: (await res.json()) as any };
  }
  const as = (seat: Seat) => (method: string, path: string, body?: unknown) =>
    call(method, `/rooms/${seat.code}${path}`, body, seat.token);

  async function connect(seat: Seat, origin = ORIGIN) {
    const socket = io(base, {
      auth: { code: seat.code, token: seat.token },
      transports: ['websocket'],
      extraHeaders: { origin },
      reconnection: false,
    });
    sockets.push(socket);
    const seen: any[] = [];
    socket.on('room', (s) => seen.push(s));
    await new Promise<void>((resolve, reject) => {
      socket.on('connect', () => resolve());
      socket.on('connect_error', reject);
    });
    return { socket, seen };
  }

  async function until(seat: Seat, test: (room: any) => boolean, ms = 5000) {
    const deadline = Date.now() + ms;
    for (;;) {
      const { body } = await as(seat)('GET', '/state');
      if (body.room && test(body.room)) return body.room;
      if (Date.now() > deadline) throw new Error(`Timed out. Last state: ${JSON.stringify(body)}`);
      await new Promise((r) => setTimeout(r, 40));
    }
  }

  const create = async (name = 'Vijay') => (await call('POST', '/rooms', { name, avatar })).body as Seat;
  const join = async (code: string, name: string) =>
    (await call('POST', `/rooms/${code}/players`, { name, avatar })).body as Seat;

  async function startGame(owner: Seat, settings = {}) {
    await as(owner)('PATCH', '/settings', { category: 'General', rounds: 3, roundSeconds: 60, ...settings });
    const res = await as(owner)('POST', '/start');
    if (res.status !== 202) throw new Error(JSON.stringify(res));
    return until(owner, (r) => r.status === 'playing');
  }

  return {
    db, server, base, call, as, connect, until, create, join, startGame,
    async close(keepDb = false) {
      sockets.forEach((s) => s.close());
      await server.close();
      if (!keepDb) await db.close();
    },
  };
}
