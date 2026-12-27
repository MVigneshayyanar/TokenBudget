import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildApp } from '../src/http.js';
import { MockAi } from '../src/ai.js';
import { shownPlayers } from '../src/rules.js';
import { avatar, setup } from './helpers.js';

test('only public teams with someone in them are listed, and locking one takes it off the list', async (t) => {
  const s = await setup();
  t.after(() => s.close());
  const list = async () => {
    // The answer is shared for five seconds, so each look uses a fresh copy of the app.
    const http = buildApp({ db: s.db, ai: new MockAi(1), webOrigin: [], liveCountBase: 0 }).listen(0);
    const res = await fetch(`http://127.0.0.1:${(http.address() as any).port}/api/live`);
    http.close();
    return (await res.json()) as any;
  };
  await s.create('Hidden');
  const open = (await s.call('POST', '/rooms', { name: 'Vijay', avatar, isPublic: true, teamName: '  Chennai   Stars ' })).body;
  await s.call('POST', '/solo', { name: 'Solo', avatar, device: 'a'.repeat(43) });
  const live = await list();
  assert.equal(live.players, 3);
  assert.deepEqual(live.rooms, [{ code: open.code, teamName: 'Chennai Stars', category: '', status: 'lobby', currentRound: 0, rounds: 5, players: 1, owner: 'Vijay', avatar }]);

  const guest = await s.join(open.code, 'Anitha');
  assert.equal((await list()).rooms[0].players, 2);
  assert.equal((await s.as(guest)('PATCH', '/settings', { isPublic: false })).status, 403);
  await s.as(open)('PATCH', '/settings', { isPublic: false });
  assert.deepEqual((await list()).rooms, []);
  assert.equal((await s.as(open)('GET', '/state')).body.room.isPublic, false);

  await s.as(open)('PATCH', '/settings', { isPublic: true });
  await s.db.query("update players set last_seen_at = now() - interval '1 hour'");
  assert.deepEqual((await list()).rooms, [], 'an empty team is not offered');
});

test('a team has the name it was given, or one made from its owner', async (t) => {
  const s = await setup();
  t.after(() => s.close());
  const named = (await s.call('POST', '/rooms', { name: 'Vijay', avatar, teamName: 'சென்னை Stars' })).body;
  assert.equal((await s.as(named)('GET', '/state')).body.room.teamName, 'சென்னை Stars');
  assert.equal((await s.call('GET', `/rooms/${named.code}`)).body.teamName, 'சென்னை Stars');
  assert.equal((await s.as(await s.create())('GET', '/state')).body.room.teamName, 'Vijay’s team');
  for (const teamName of ['x'.repeat(25), '   ']) assert.equal((await s.call('POST', '/rooms', { name: 'Vijay', avatar, teamName })).status, 400);

  await s.db.query('update rooms set team_name = null where code = $1', [named.code]);
  assert.equal((await s.call('GET', `/rooms/${named.code}`)).body.teamName, `Team ${named.code}`);
});

test('the shown player count drifts, stays in range, and gives way to real players', () => {
  const day = Array.from({ length: 17_280 }, (_, i) => shownPlayers(0, 1248, 1_800_000_000_000 + i * 5000));
  assert.ok(Math.min(...day) >= 1000 && Math.max(...day) <= 2000);
  const steps = day.slice(1).map((n, i) => n - day[i]!);
  assert.ok(steps.some((n) => n > 0) && steps.some((n) => n < 0));
  assert.ok(steps.every((n) => Math.abs(n) <= 15), 'it never jumps');
  const at = 1_800_000_000_000;
  for (let real = 0; real < 3500; real++) assert.ok(shownPlayers(real + 1, 1248, at) >= shownPlayers(real, 1248, at), 'a new player never lowers it');
  assert.equal(shownPlayers(3000, 1248, at), 3000);
  assert.equal(shownPlayers(7, 0, at), 7);
});
