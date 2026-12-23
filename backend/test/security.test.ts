import assert from 'node:assert/strict';
import { test } from 'node:test';
import { avatar, setup } from './helpers.js';

test('only the owner controls the game, and only members see it', async (t) => {
  const s = await setup();
  t.after(() => s.close());
  const owner = await s.create();
  const guest = await s.join(owner.code, 'Anitha');
  const other = await s.create('Mallory');
  const asGuest = s.as(guest);
  assert.equal((await asGuest('PATCH', '/settings', { rounds: 10 })).status, 403);
  assert.equal((await asGuest('POST', '/start')).status, 403);
  assert.equal((await asGuest('POST', '/next')).status, 403);
  assert.equal((await asGuest('POST', '/end-round')).status, 403);
  assert.equal((await asGuest('POST', '/play-again')).status, 403);
  assert.equal((await asGuest('DELETE', `/players/${owner.playerId}`)).status, 403);
  assert.equal((await s.call('GET', `/rooms/${owner.code}/state`)).status, 401);
  // A valid token for one team is useless in another.
  assert.equal((await s.call('GET', `/rooms/${owner.code}/state`, undefined, other.token)).status, 401);
  assert.equal((await s.as(owner)('DELETE', `/players/${other.playerId}`)).status, 404);
});

test('only the current answer reaches clients, never the question, later rounds or tokens', async (t) => {
  const s = await setup();
  t.after(() => s.close());
  const owner = await s.create();
  const live = await s.connect(owner);
  await s.startGame(owner);
  await new Promise((r) => setTimeout(r, 150));
  const sent = JSON.stringify(live.seen) + JSON.stringify((await s.as(owner)('GET', '/state')).body);
  assert.ok(sent.includes('Tokyo'));
  for (const secret of ['Japan', 'accepted', 'token_hash', owner.token, 'Jupiter']) {
    assert.ok(!sent.includes(secret), `leaked ${secret}`);
  }
  const [row] = await s.db.query('select token_hash from players where id = $1', [owner.playerId]);
  assert.notEqual(row!.token_hash, owner.token);
});

test('removed players lose their socket and their token', async (t) => {
  const s = await setup();
  t.after(() => s.close());
  const owner = await s.create();
  const guest = await s.join(owner.code, 'Anitha');
  const { socket } = await s.connect(guest);
  const removed = new Promise((r) => socket.on('removed', () => r(true)));
  const closed = new Promise((r) => socket.on('disconnect', () => r(true)));
  assert.equal((await s.as(owner)('DELETE', `/players/${guest.playerId}`)).status, 200);
  assert.ok(await removed);
  assert.ok(await closed);
  assert.equal((await s.as(guest)('GET', '/state')).status, 401);
  await assert.rejects(s.connect(guest), /unauthorized/);
});

test('sockets need a valid token and an allowed origin', async (t) => {
  const s = await setup();
  t.after(() => s.close());
  const owner = await s.create();
  await assert.rejects(s.connect({ ...owner, token: 'x'.repeat(43) }), /unauthorized/);
  await assert.rejects(s.connect(owner, 'https://evil.example'));
  const res = await fetch(`${s.base}/api/health`, { headers: { origin: 'https://evil.example' } });
  assert.equal(res.headers.get('access-control-allow-origin'), null);
});

test('bad input is refused', async (t) => {
  const s = await setup();
  t.after(() => s.close());
  const owner = await s.create();
  const post = (body: unknown) => s.call('POST', `/rooms/${owner.code}/players`, body);
  assert.equal((await post({ name: '', avatar })).status, 400);
  assert.equal((await post({ name: '\u202e\u0000 ', avatar })).status, 400);
  assert.equal((await post({ name: 'x'.repeat(21), avatar })).status, 400);
  assert.equal((await post({ name: 'A', avatar: { ...avatar, color: 99 } })).status, 400);
  assert.equal((await post({ name: 'A', avatar: { ...avatar, extra: '<svg>' } })).status, 400);
  assert.equal((await post({ name: 'VIJAY', avatar })).status, 409);
  assert.equal((await post({ name: "Robert'); drop table players;--".slice(0, 20), avatar })).status, 201);
  for (const bad of [{ rounds: 2 }, { rounds: 11 }, { rounds: 3.5 }, { roundSeconds: 30 }, { roundSeconds: 660 }, { ownerId: 'x' }]) {
    assert.equal((await s.as(owner)('PATCH', '/settings', bad)).status, 400, JSON.stringify(bad));
  }
  const huge = await s.call('POST', '/rooms', { name: 'x'.repeat(20_000), avatar });
  assert.equal(huge.status, 413);
});

test('guessing team codes is throttled', async (t) => {
  const s = await setup();
  t.after(() => s.close());
  const statuses = [];
  for (let i = 0; i < 32; i++) statuses.push((await s.call('GET', '/rooms/ZZZZZZ')).status);
  assert.equal(statuses[0], 404);
  assert.equal(statuses.at(-1), 429);
});
