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
  await s.startGame(owner);
  const sent = JSON.stringify((await s.as(owner)('GET', '/state')).body);
  assert.ok(sent.includes('Tokyo'));
  for (const secret of ['Japan', 'accepted', 'token_hash', owner.token, 'Jupiter']) {
    assert.ok(!sent.includes(secret), `leaked ${secret}`);
  }
  const [row] = await s.db.query('select token_hash from players where id = $1', [owner.playerId]);
  assert.notEqual(row!.token_hash, owner.token);
});

test('removed players lose access at once', async (t) => {
  const s = await setup();
  t.after(() => s.close());
  const owner = await s.create();
  const guest = await s.join(owner.code, 'Anitha');
  assert.equal((await s.as(guest)('GET', '/state')).status, 200);
  assert.equal((await s.as(owner)('DELETE', `/players/${guest.playerId}`)).status, 200);
  assert.equal((await s.as(guest)('GET', '/state')).status, 401);
  assert.equal((await s.as(guest)('POST', '/attempts', { prompt: 'x' })).status, 401);
});

test('other websites cannot read the API from a browser', async (t) => {
  const s = await setup();
  t.after(() => s.close());
  const origin = async (value: string) =>
    (await fetch(`${s.base}/api/health`, { headers: { origin: value } })).headers.get('access-control-allow-origin');
  assert.equal(await origin('https://evil.example'), null);
  assert.equal(await origin('http://localhost:3000'), 'http://localhost:3000');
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

test('guessing team codes is throttled across copies of the server', async (t) => {
  const s = await setup();
  const other = await setup({ db: s.db });
  t.after(async () => { await other.close(true); await s.close(); });
  await s.db.query('delete from rate_limits');
  const statuses = [];
  for (let i = 0; i < 32; i++) statuses.push((await (i % 2 ? other : s).call('GET', '/rooms/ZZZZZZ')).status);
  assert.equal(statuses[0], 404);
  assert.equal(statuses.at(-1), 429);
});
