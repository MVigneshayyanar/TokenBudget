import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setup, type Seat } from './helpers.js';

type Server = Awaited<ReturnType<typeof setup>>;
const away = (s: Server, seat: Seat, seconds: number) =>
  s.db.query('update players set last_seen_at = now() - make_interval(secs => $2) where id = $1', [seat.playerId, seconds]);

test('when everyone has left, the first person to join by the link owns the team', async (t) => {
  const s = await setup();
  t.after(() => s.close());
  const owner = await s.create();
  const guest = await s.join(owner.code, 'Anitha');
  await s.as(owner)('POST', '/leave');
  await s.as(guest)('POST', '/leave');
  const first = await s.join(owner.code, 'Balu');
  const second = await s.join(owner.code, 'Chitra');
  assert.equal((await s.until(second, () => true)).ownerId, first.playerId);
  assert.equal((await s.as(first)('PATCH', '/settings', { rounds: 4 })).status, 200);
  assert.equal((await s.as(second)('PATCH', '/settings', { rounds: 5 })).status, 403);
});

test('an owner who closed the page is replaced by the earliest joiner who is here', async (t) => {
  const s = await setup();
  t.after(() => s.close());
  const owner = await s.create();
  const gone = await s.join(owner.code, 'Anitha');
  const first = await s.join(owner.code, 'Balu');
  const second = await s.join(owner.code, 'Chitra');
  await s.as(owner)('PATCH', '/settings', { presenting: true });

  // Away for a minute, for example to share the link: still the owner.
  await away(s, owner, 60);
  await away(s, gone, 500);
  assert.equal((await s.until(second, () => true)).ownerId, owner.playerId);

  await away(s, owner, 130);
  const room = await s.until(second, (r) => r.ownerId !== owner.playerId);
  assert.deepEqual([room.ownerId, room.presenter], [first.playerId, null]);

  // Coming back does not take the team away again.
  assert.equal((await s.until(owner, () => true)).ownerId, first.playerId);
  assert.equal((await s.as(owner)('POST', '/start')).status, 403);
});

test('an owner alone in the team keeps it, however long they were away', async (t) => {
  const s = await setup();
  t.after(() => s.close());
  const owner = await s.create();
  await away(s, owner, 5000);
  assert.equal((await s.until(owner, () => true)).ownerId, owner.playerId);
});

test('the live count covers only people who are here now', async (t) => {
  const s = await setup();
  t.after(() => s.close());
  const owner = await s.create();
  const guest = await s.join(owner.code, 'Anitha');
  const left = await s.join(owner.code, 'Balu');
  await s.as(left)('POST', '/leave');
  await away(s, guest, 60);
  assert.deepEqual((await s.call('GET', '/live')).body, { players: 1, rooms: [] });
});
