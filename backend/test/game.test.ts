import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AiError, MockAi, type Ai } from '../src/ai.js';
import { setup } from './helpers.js';

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

test('a full three-round game, from lobby to final table to play again', async (t) => {
  const s = await setup();
  t.after(() => s.close());
  const owner = await s.create();
  assert.match(owner.code, /^[A-Z2-9]{6}$/);
  const guest = await s.join(owner.code.toLowerCase(), 'Anitha');
  const ownerLive = await s.connect(owner);
  await s.connect(guest);
  const room = await s.startGame(owner);
  assert.deepEqual([room.round.number, room.round.answer], [1, 'Tokyo']);
  assert.equal(room.history.length, 0);

  // Round 1: owner fails once then solves; the failed prompt is charged.
  const miss = await s.as(owner)('POST', '/attempts', { prompt: 'hello there' });
  assert.deepEqual([miss.status, miss.body.outcome, miss.body.tokens], [201, 'wrong', 2]);
  const hit = await s.as(owner)('POST', '/attempts', { prompt: 'japan capital' });
  assert.deepEqual([hit.body.solved, hit.body.reply], [true, 'Tokyo']);
  assert.equal((await s.as(owner)('POST', '/attempts', { prompt: 'japan' })).status, 409);
  // Once everyone present has solved it, the round closes by itself.
  await s.as(guest)('POST', '/attempts', { prompt: 'japan' });
  let state = await s.until(owner, (r) => r.status === 'reveal');
  assert.deepEqual(state.history[0].best, { name: 'Anitha', prompt: 'japan', tokens: 1 });
  assert.match(state.history[0].question, /Japan/);
  assert.deepEqual(state.players.map((p: any) => [p.name, p.rank, p.solved, p.tokens]), [
    ['Anitha', 1, 1, 1],
    ['Vijay', 2, 1, 4],
  ]);

  // Rounds 2 and 3, moved along by the owner. A double click must not skip a round.
  await Promise.all([s.as(owner)('POST', '/next'), s.as(owner)('POST', '/next')]);
  state = await s.until(owner, (r) => r.status === 'playing');
  assert.equal(state.currentRound, 2);
  await s.as(owner)('POST', '/attempts', { prompt: 'biggest planet' });
  await s.as(owner)('POST', '/end-round');
  await s.as(owner)('POST', '/next');
  state = await s.until(owner, (r) => r.currentRound === 3 && r.status === 'playing');
  await s.as(owner)('POST', '/end-round');
  await s.as(owner)('POST', '/next');
  state = await s.until(owner, (r) => r.status === 'finished');
  assert.equal(state.players[0].name, 'Vijay');
  assert.equal(state.history.length, 3);
  assert.ok(ownerLive.seen.some((r) => r.status === 'playing'), 'live snapshots were pushed');

  assert.equal((await s.as(owner)('POST', '/play-again')).status, 200);
  state = await s.until(owner, (r) => r.status === 'lobby');
  assert.deepEqual([state.gameNo, state.players[0].tokens, state.history.length], [2, 0, 0]);
});

test('timers alone carry a game to the end when the owner is away', async (t) => {
  const s = await setup({ timing: { roundMs: 150, revealMs: 60 } });
  t.after(() => s.close());
  const owner = await s.create();
  await s.startGame(owner).catch(() => {});
  const room = await s.until(owner, (r) => r.status === 'finished');
  assert.equal(room.history.length, 3);
});

test('a prompt sent before the bell counts even if the reply lands after it', async (t) => {
  const slow: Ai = {
    generate: (c, n) => new MockAi(0).generate(c, n),
    answer: async () => (await pause(500), { text: 'Tokyo', tokens: 1 }),
  };
  const s = await setup({ ai: slow, timing: { roundMs: 300 } });
  t.after(() => s.close());
  const owner = await s.create();
  await s.startGame(owner);
  const res = await s.as(owner)('POST', '/attempts', { prompt: 'japan' });
  assert.equal(res.body.solved, true);
  const room = await s.until(owner, (r) => r.status === 'reveal');
  assert.equal(room.players[0].solved, 1);
  assert.equal((await s.as(owner)('POST', '/attempts', { prompt: 'japan' })).status, 409);
});

test('AI failures cost nothing, and only one prompt runs at a time', async (t) => {
  let fail = true;
  const flaky: Ai = {
    generate: (c, n) => new MockAi(0).generate(c, n),
    answer: async () => {
      await pause(50);
      if (fail) throw new AiError('Gemini did not respond. Try again.');
      return { text: 'Tokyo', tokens: 1 };
    },
  };
  const s = await setup({ ai: flaky });
  t.after(() => s.close());
  const owner = await s.create();
  await s.startGame(owner);
  assert.equal((await s.as(owner)('POST', '/attempts', { prompt: 'japan' })).status, 503);
  assert.equal((await s.as(owner)('GET', '/state')).body.attempts.length, 0);
  fail = false;
  const both = await Promise.all([1, 2].map(() => s.as(owner)('POST', '/attempts', { prompt: 'japan' })));
  assert.deepEqual(both.map((r) => r.status).sort(), [201, 429]);
});

test('questions containing the answer are rejected free of charge, and attempts are capped', async (t) => {
  const s = await setup({ ai: new MockAi(0) });
  t.after(() => s.close());
  const owner = await s.create();
  const guest = await s.join(owner.code, 'Anitha');
  await s.connect(guest);
  await s.startGame(owner);
  assert.equal((await s.as(owner)('POST', '/attempts', { prompt: 'say tokyo' })).status, 422);
  assert.equal((await s.as(owner)('GET', '/state')).body.room.players[0].tokens, 0);
  for (let i = 0; i < 10; i++) assert.equal((await s.as(owner)('POST', '/attempts', { prompt: 'no' })).status, 201);
  assert.equal((await s.as(owner)('POST', '/attempts', { prompt: 'japan' })).status, 409);
});

test('if the tasks cannot be written, the team returns to the lobby with a reason', async (t) => {
  const broken: Ai = {
    generate: async () => { throw new AiError('Try a broader category.'); },
    answer: async () => ({ text: '', tokens: 0 }),
  };
  const s = await setup({ ai: broken });
  t.after(() => s.close());
  const owner = await s.create();
  assert.equal((await s.as(owner)('POST', '/start')).status, 409, 'no category yet');
  await s.as(owner)('PATCH', '/settings', { category: 'zzz' });
  await s.as(owner)('POST', '/start');
  const room = await s.until(owner, (r) => r.status === 'lobby' && r.error);
  assert.equal(room.error, 'Try a broader category.');
});

test('ownership passes on when the owner leaves, even through an empty team', async (t) => {
  const s = await setup();
  t.after(() => s.close());
  const owner = await s.create();
  const guest = await s.join(owner.code, 'Anitha');
  await s.as(owner)('POST', '/leave');
  assert.equal((await s.as(guest)('GET', '/state')).body.room.ownerId, guest.playerId);
  await s.as(guest)('POST', '/leave');
  const late = await s.join(owner.code, 'Ravi');
  assert.equal((await s.as(late)('GET', '/state')).body.room.ownerId, late.playerId);
});

test('a restart picks the running round back up', async (t) => {
  const first = await setup();
  const owner = await first.create();
  await first.startGame(owner);
  await first.close(true);
  const second = await setup({ db: first.db });
  t.after(() => second.close());
  await second.server.game.recover();
  const res = await second.as(owner)('POST', '/attempts', { prompt: 'japan' });
  assert.equal(res.body.solved, true);
});
