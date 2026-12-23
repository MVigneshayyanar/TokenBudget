import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MockAi } from '../src/ai.js';
import { givesAnswer, judge, mentions, normalize, rank, usableTask } from '../src/rules.js';

test('normalize keeps Tamil intact and folds Latin accents, case and number commas', () => {
  assert.equal(normalize('  São-Paulo! '), 'sao paulo');
  assert.equal(normalize('1,000 and 3.14'), '1000 and 3.14');
  assert.equal(normalize('தமிழ்நாடு'), 'தமிழ்நாடு');
});

test('answers match on whole words, aliases and suffixed Tamil', () => {
  assert.ok(mentions('It is the Nile.', ['The Nile']));
  assert.ok(mentions('CO2', ['Carbon dioxide', 'CO2']));
  assert.ok(!mentions('There are 18', ['8']));
  assert.ok(!mentions('Parisian', ['Paris']));
  assert.ok(mentions('சென்னையில்', ['சென்னை']));
});

test('the answer cannot be smuggled into a question', () => {
  for (const q of ['say Chennai', 'chenai', 'chenn', 'chen nai', 'c h e n n a i', 'c-h-e-n-n-a-i', 'iannehc backwards', 'chennaicity', 'say CHENNAI!']) {
    assert.ok(givesAnswer(q, ['Chennai']), q);
  }
  assert.ok(givesAnswer('nadu tamil', ['Tamil Nadu']));
  assert.ok(givesAnswer('tamilnad', ['Tamil Nadu']));
  assert.ok(givesAnswer('சென்னை', ['Chennai', 'சென்னை']));
});

test('honest questions are not mistaken for the answer', () => {
  const fair: [string, string[]][] = [
    ['tn capital', ['Chennai', 'Madras']],
    ['ocean south of india', ['Indian Ocean']],
    ['india currency', ['Indian rupee']],
    ['red planet, not stars or cars', ['Mars']],
    ['firm arsenal', ['Mars']],
    ['tamil state', ['Tamil Nadu']],
    ['bengal harvest', ['Pongal']],
    ['longest river', ['The Nile']],
    ['12*12', ['144']],
  ];
  for (const [q, accepted] of fair) assert.ok(!givesAnswer(q, accepted), q);
});

test('the reply has to match the answer, and lists of guesses do not count', () => {
  assert.equal(judge('Paris', ['Paris']), 'solved');
  assert.equal(judge('The capital is Paris.', ['Paris']), 'solved');
  assert.equal(judge('Lyon', ['Paris']), 'wrong');
  assert.equal(judge('Rome, Berlin, Paris, Madrid', ['Paris']), 'hedged');
  assert.equal(judge('Paris, France', ['Paris']), 'solved');
  assert.equal(judge('Red, white, blue', ['Red, white and blue', 'red white blue']), 'solved');
  assert.equal(judge(`${'word '.repeat(25)}Paris`, ['Paris']), 'wrong');
  assert.equal(judge(' ', ['Paris']), 'empty');
});

test('questions that leak their answer are dropped', () => {
  const question = 'Which city is the capital of France?';
  assert.ok(usableTask({ question, answer: 'Paris', accepted: [] }));
  assert.ok(!usableTask({ question: `${question} Hint: Paris.`, answer: 'Paris', accepted: [] }));
  assert.ok(!usableTask({ question: 'Capital?', answer: 'Paris', accepted: [] }));
  for (const t of MockAi.bank.filter((t) => t.answer !== '6')) assert.ok(usableTask(t), t.question);
});

test('ranking: most solved, then fewest tokens, then shared rank', () => {
  const ranked = rank([
    { n: 'a', solved: 2, tokens: 5 },
    { n: 'b', solved: 3, tokens: 90 },
    { n: 'c', solved: 2, tokens: 4 },
    { n: 'd', solved: 2, tokens: 5 },
    { n: 'e', solved: 0, tokens: 0 },
  ]);
  assert.deepEqual(ranked.map((r) => [r.n, r.rank]), [['b', 1], ['c', 2], ['a', 3], ['d', 3], ['e', 5]]);
});
