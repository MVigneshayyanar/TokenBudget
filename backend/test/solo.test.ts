import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AiError, MockAi } from '../src/ai.js';
import { avatar, setup, type Seat } from './helpers.js';

const device = (letter: string) => letter.repeat(43);
type Server = Awaited<ReturnType<typeof setup>>;
const play = async (s: Server, letter: string, name = 'Vijay') => {
  const res = await s.call('POST', '/solo', { name, avatar, device: device(letter) });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  return res.body as Seat;
};
const KEYS = ['japan', 'planet', '12 * 12', 'plant', 'romeo'];

test('solving all five solo rounds wins, and the game cannot be played again that day', async (t) => {
  const s = await setup();
  t.after(() => s.close());
  const seat = await play(s, 'a');
  for (const [i, prompt] of KEYS.entries()) {
    const room = await s.until(seat, (r) => r.status === 'playing' && r.currentRound === i + 1);
    assert.deepEqual([room.category, room.rounds, room.solo.lost], ['General knowledge', 5, false]);
    assert.equal((await s.as(seat)('POST', '/attempts', { prompt })).body.solved, true, prompt);
    await s.until(seat, (r) => r.status === 'reveal');
    await s.as(seat)('POST', '/next');
  }
  const done = await s.until(seat, (r) => r.status === 'finished');
  assert.deepEqual([done.solo.lost, done.players[0].solved, done.history.length], [false, 5, 5]);

  assert.deepEqual(await play(s, 'a', 'Another name'), seat);
  assert.equal((await s.as(seat)('POST', '/play-again')).status, 409);
  assert.equal((await s.as(seat)('POST', '/start')).status, 409);
});

test('missing a solo round ends the game until the next day, with a new set of answers', async (t) => {
  let day = '2026-01-01';
  const s = await setup({ timing: { today: () => day } });
  t.after(() => s.close());
  const seat = await play(s, 'a');
  await s.as(seat)('POST', '/attempts', { prompt: 'no idea' });
  await s.as(seat)('POST', '/end-round');
  const shown = await s.until(seat, (r) => r.status === 'reveal');
  assert.equal(shown.solo.lost, true);
  assert.equal(shown.history[0].answer, 'Tokyo');
  await s.as(seat)('POST', '/next');
  const over = await s.until(seat, (r) => r.status === 'finished');
  assert.equal(over.history.length, 1, 'answers of rounds never reached stay hidden');
  assert.equal((await play(s, 'a')).code, seat.code);

  day = '2026-01-02';
  const next = await play(s, 'a');
  assert.notEqual(next.code, seat.code);
  assert.equal((await s.until(next, () => true)).status, 'playing');
  assert.equal((await s.db.query('select day from daily_tasks')).length, 2);
});

test('two taps at once open one solo game', async (t) => {
  const s = await setup();
  t.after(() => s.close());
  const [a, b] = await Promise.all([play(s, 'a'), play(s, 'a')]);
  assert.deepEqual(a, b);
  assert.equal((await s.db.query('select 1 as x from rooms')).length, 1);
});

test('an AI failure does not use up the day', async (t) => {
  const ai = new MockAi(1);
  const generate = ai.generate.bind(ai);
  ai.generate = () => Promise.reject(new AiError('down'));
  const s = await setup({ ai });
  t.after(() => s.close());
  assert.equal((await s.call('POST', '/solo', { name: 'Vijay', avatar, device: device('a') })).status, 503);
  ai.generate = generate;
  await play(s, 'a');
});

test('a solo game cannot be found or joined, and needs a proper device secret', async (t) => {
  const s = await setup();
  t.after(() => s.close());
  const { code } = await play(s, 'a');
  assert.equal((await s.call('GET', `/rooms/${code}`)).status, 404);
  assert.equal((await s.call('POST', `/rooms/${code}/players`, { name: 'Guest', avatar })).status, 404);
  assert.equal((await s.call('POST', '/solo', { name: 'Vijay', avatar, device: 'short' })).status, 400);
  assert.equal((await s.call('POST', '/solo', { name: 'Vijay', avatar })).status, 400);
});

test('solo players see only replies that several others got, without names or questions', async (t) => {
  const s = await setup();
  t.after(() => s.close());
  const [a, b, c] = [await play(s, 'a'), await play(s, 'b', 'Balu'), await play(s, 'c', 'Chitra')];
  await s.as(b)('POST', '/attempts', { prompt: 'secret words' });
  assert.deepEqual((await s.until(a, () => true)).replies, []);
  await s.as(c)('POST', '/attempts', { prompt: 'other words' });
  await new Promise((r) => setTimeout(r, 350)); // The snapshot is shared for 300 ms.
  const { replies } = await s.until(a, () => true);
  assert.deepEqual(replies.map((r: any) => [r.reply, r.people, r.name, r.playerId, r.solved]), [['I am not sure', 2, null, null, false]]);
  assert.doesNotMatch(JSON.stringify(replies), /words|Balu|Chitra/);
});

test('teammates see each other’s AI replies for this round, but never the questions', async (t) => {
  const s = await setup();
  t.after(() => s.close());
  const owner = await s.create();
  const guest = await s.join(owner.code, 'Anitha');
  await s.startGame(owner);
  await s.as(guest)('POST', '/attempts', { prompt: 'secret words' });
  let room = await s.until(owner, (r) => r.replies.length === 1);
  assert.deepEqual([room.solo, room.replies[0].name, room.replies[0].reply, room.replies[0].playerId], [null, 'Anitha', 'I am not sure', guest.playerId]);
  assert.doesNotMatch(JSON.stringify(room.replies), /secret/);
  await s.as(owner)('POST', '/end-round');
  await s.as(owner)('POST', '/next');
  room = await s.until(owner, (r) => r.currentRound === 2);
  assert.deepEqual(room.replies, []);
});
