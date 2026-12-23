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

  assert.equal((await s.as(owner)('POST', '/play-again')).status, 200);
  state = await s.until(owner, (r) => r.status === 'lobby');
  assert.deepEqual([state.gameNo, state.players[0].tokens, state.history.length], [2, 0, 0]);
});

test('deadlines alone carry a game to the end while anyone is watching', async (t) => {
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
  await s.join(owner.code, 'Anitha');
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

test('two copies of the server share one game without double-stepping it', async (t) => {
  const a = await setup({ timing: { revealMs: 700 } });
  const b = await setup({ db: a.db, timing: { revealMs: 700 } });
  t.after(async () => { await b.close(true); await a.close(); });
  const owner = await a.create();
  const guest = await b.join(owner.code, 'Anitha');
  await a.startGame(owner);
  // Both players solve at once, each through a different copy.
  const hits = await Promise.all([
    a.as(owner)('POST', '/attempts', { prompt: 'japan' }),
    b.as(guest)('POST', '/attempts', { prompt: 'japan capital' }),
  ]);
  assert.deepEqual(hits.map((h) => h.body.solved), [true, true]);
  const room = await b.until(guest, (r) => r.status === 'reveal');
  assert.deepEqual(room.players.map((p: any) => p.tokens), [1, 2]);
  // Many polls hit both copies as the deadline passes. The game must move on by exactly one round.
  await new Promise((r) => setTimeout(r, 750));
  await Promise.all(Array.from({ length: 12 }, (_, i) => (i % 2 ? a.as(owner) : b.as(guest))('GET', '/state')));
  const after = await b.until(guest, (r) => r.status === 'playing');
  assert.equal(after.currentRound, 2);
  // One prompt at a time holds even when the second goes to the other copy.
  const both = await Promise.all([a, b].map((s) => s.as(owner)('POST', '/attempts', { prompt: 'nothing' })));
  assert.deepEqual(both.map((r) => r.status).sort(), [201, 429]);
});

test('a player who goes quiet does not hold the round up', async (t) => {
  const s = await setup({ timing: { presenceMs: 600 } });
  t.after(() => s.close());
  const owner = await s.create();
  await s.join(owner.code, 'Anitha');
  await s.startGame(owner);
  await s.as(owner)('POST', '/attempts', { prompt: 'japan' });
  const room = await s.until(owner, (r) => r.status === 'reveal');
  assert.equal(room.players.find((p: any) => p.name === 'Anitha').online, false);
});

test('work abandoned by a crashed function does not freeze the game', async (t) => {
  const s = await setup({ timing: { roundMs: 200 } });
  t.after(() => s.close());
  const owner = await s.create();
  await s.startGame(owner);
  await s.db.query(`insert into pending_prompts select r.id, p.id, now() - interval '5 minutes' from rounds r, players p where r.number = 1`);
  await s.until(owner, (r) => r.status === 'reveal');
  await s.db.query(`update rooms set status = 'generating', generating_at = now() - interval '5 minutes'`);
  const room = await s.until(owner, (r) => r.status === 'lobby');
  assert.match(room.error, /too long/);
});

test('an owner who presents is not ranked, cannot ask, and does not hold a round open', async (t) => {
  const s = await setup();
  t.after(() => s.close());
  const owner = await s.create();
  await s.as(owner)('PATCH', '/settings', { category: 'General', rounds: 3, roundSeconds: 60, presenting: true });
  const alone = await s.as(owner)('POST', '/start');
  assert.equal(alone.status, 409);
  assert.match(alone.body.error, /at least one player/);

  const guest = await s.join(owner.code, 'Anitha');
  assert.equal((await s.as(guest)('PATCH', '/settings', { presenting: true })).status, 403);
  let room = await s.startGame(owner);
  assert.equal(room.presenter.name, 'Vijay');
  assert.deepEqual(room.players.map((p: any) => p.name), ['Anitha']);
  assert.equal((await s.as(owner)('POST', '/attempts', { prompt: 'japan' })).status, 403);

  // The only player solves it, so the round closes even though the presenter is online and has not asked anything.
  await s.as(guest)('POST', '/attempts', { prompt: 'japan' });
  room = await s.until(owner, (r) => r.status === 'reveal');
  assert.equal(room.history[0].best.name, 'Anitha');
  assert.equal((await s.as(owner)('PATCH', '/settings', { presenting: false })).status, 409);

  // Ownership passes to a player, who has to be able to carry on playing.
  await s.as(owner)('POST', '/leave');
  room = await s.until(guest, () => true);
  assert.deepEqual([room.ownerId, room.presenter, room.players.length], [guest.playerId, null, 1]);
  await s.as(guest)('POST', '/next');
  await s.until(guest, (r) => r.status === 'playing');
  assert.equal((await s.as(guest)('POST', '/attempts', { prompt: 'biggest planet' })).status, 201);
});

test('presenting can be switched off again in the lobby', async (t) => {
  const s = await setup();
  t.after(() => s.close());
  const owner = await s.create();
  await s.as(owner)('PATCH', '/settings', { presenting: true });
  await s.as(owner)('PATCH', '/settings', { rounds: 4 });
  let { room } = (await s.as(owner)('GET', '/state')).body;
  assert.deepEqual([room.presenter.id, room.players.length, room.rounds], [owner.playerId, 0, 4]);
  await s.as(owner)('PATCH', '/settings', { presenting: false });
  ({ room } = (await s.as(owner)('GET', '/state')).body);
  assert.deepEqual([room.presenter, room.players.length], [null, 1]);
});
