import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { test, type TestContext } from 'node:test';
import { AiError, GeminiAi } from '../src/ai.js';

type Reply = { status?: number; json: unknown };

/** A local stand-in for Google's endpoint, so request shape and error handling are really exercised. */
async function fake(t: TestContext, handler: (path: string, body: any, n: number) => Reply) {
  const calls: { path: string; body: any }[] = [];
  const http = createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      const body = JSON.parse(raw);
      calls.push({ path: req.url!, body });
      const { status = 200, json } = handler(req.url!, body, calls.length);
      res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(json));
    });
  });
  await new Promise<void>((r) => http.listen(0, '127.0.0.1', r));
  t.after(() => http.close());
  return { calls, ai: new GeminiAi('test-key', 'test-model', `http://127.0.0.1:${(http.address() as AddressInfo).port}`) };
}
const says = (text: string) => ({ json: { candidates: [{ content: { role: 'model', parts: [{ text }] } }] } });

test('charges only for the player’s words and sends no sampling settings', async (t) => {
  const { ai, calls } = await fake(t, (path) =>
    path.includes('countTokens') ? { json: { totalTokens: 3 } } : says('M. K. Stalin'),
  );
  assert.deepEqual(await ai.answer('tn cm name'), { text: 'M. K. Stalin', tokens: 3 });
  const count = calls.find((c) => c.path.includes('countTokens'))!;
  assert.ok(!JSON.stringify(count.body).includes('Answer the user'));
  const generate = calls.find((c) => c.path.includes('generateContent'))!;
  assert.ok(JSON.stringify(generate.body.systemInstruction).includes('final answer'));
  assert.equal(generate.body.generationConfig.temperature, undefined);
});

test('keeps only tasks the model can answer, then tops up', async (t) => {
  const long = (n: number) => `This is a deliberately wordy and friendly question about topic number ${n}, is it not?`;
  let drafts = 0;
  const { ai } = await fake(t, (_path, body) => {
    const prompt = body.contents[0].parts[0].text as string;
    if (prompt.startsWith('Prepare')) {
      const from = drafts++ * 10;
      return says(JSON.stringify({ tasks: [1, 2, 3, 4].map((i) => ({ question: long(from + i), answer: `ans${from + i}x`, accepted: [] })) }));
    }
    const asked = [...prompt.matchAll(/topic number (\d+)/g)].map((m) => Number(m[1]));
    return says(JSON.stringify({ answers: asked.map((n) => (n === 2 || n === 3 ? 'no idea' : `ans${n}x`)) }));
  });
  const tasks = await ai.generate('Science', 3, []);
  assert.deepEqual(tasks.map((x) => x.answer), ['ans1x', 'ans4x', 'ans11x']);
});

test('retries once when rate limited, then gives a clear error', async (t) => {
  const limited = { status: 429, json: { error: { code: 429, message: 'quota' } } };
  const { ai, calls } = await fake(t, (path) => (path.includes('countTokens') ? { json: { totalTokens: 1 } } : limited));
  await assert.rejects(ai.answer('x'), (e: Error) => e instanceof AiError && /rate limit/.test(e.message));
  assert.equal(calls.filter((c) => c.path.includes('generateContent')).length, 2);
});

test('a bad key is reported without leaking it to players or logs', async (t) => {
  const log = t.mock.method(console, 'error', () => {});
  const { ai } = await fake(t, () => ({ status: 400, json: { error: { code: 400, message: 'API key not valid: test-key' } } }));
  await assert.rejects(ai.answer('x'), (e: Error) => /API key/.test(e.message) && !e.message.includes('test-key'));
  assert.ok(log.mock.callCount() > 0 && !JSON.stringify(log.mock.calls.map((c) => c.arguments)).includes('test-key'));
});
