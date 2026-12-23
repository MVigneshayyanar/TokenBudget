import { GeminiAi, MockAi } from './ai.js';
import { loadConfig } from './config.js';
import { openDb } from './db.js';
import { buildServer } from './server.js';

const config = loadConfig();
const db = await openDb(config.DATABASE_URL);
const demo = config.AI_PROVIDER === 'mock';
const ai = demo ? new MockAi() : new GeminiAi(config.GEMINI_API_KEY, config.GEMINI_MODEL);
const server = buildServer({ db, ai, webOrigin: config.WEB_ORIGIN, trustProxy: config.TRUST_PROXY, demo });

await server.game.recover();
const purge = () => server.game.purge(config.ROOM_TTL_DAYS).catch((err) => console.error('Cleanup failed:', err));
await purge();
setInterval(purge, 6 * 3_600_000).unref();

server.http.on('error', (err: NodeJS.ErrnoException) => {
  console.error(
    err.code === 'EADDRINUSE'
      ? `Port ${config.PORT} is already in use. Stop the other backend, or change PORT in .env.`
      : err,
  );
  process.exit(1);
});
server.http.listen(config.PORT, () => {
  console.log(`Token Budget API on port ${config.PORT} using ${demo ? 'the demo AI' : config.GEMINI_MODEL}`);
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    await server.close();
    await db.close();
    process.exit(0);
  });
}
