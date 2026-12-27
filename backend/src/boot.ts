import { GeminiAi, MockAi } from './ai.js';
import { loadConfig } from './config.js';
import { openDb } from './db.js';
import { buildApp } from './http.js';

export async function boot() {
  const config = loadConfig();
  const demo = config.AI_PROVIDER === 'mock';
  const db = await openDb(config.DATABASE_URL);
  const app = buildApp({
    db,
    ai: demo ? new MockAi() : new GeminiAi(config.GEMINI_API_KEY, config.GEMINI_MODEL),
    webOrigin: config.WEB_ORIGIN,
    trustProxy: config.TRUST_PROXY,
    ttlDays: config.ROOM_TTL_DAYS,
    liveCountBase: config.LIVE_COUNT_BASE,
    demo,
  });
  return { app, db, port: config.PORT, label: demo ? 'the demo AI' : config.GEMINI_MODEL };
}
