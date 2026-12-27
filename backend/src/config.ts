import 'dotenv/config';
import { z } from 'zod';

const schema = z
  .object({
    DATABASE_URL: z.string().regex(/^(postgres(ql)?:\/\/|pglite:)/, 'must start with postgresql:// or pglite:'),
    AI_PROVIDER: z.enum(['gemini', 'mock']).default('gemini'),
    GEMINI_API_KEY: z.string().default(''),
    GEMINI_MODEL: z.string().min(1).default('gemini-3.5-flash-lite'),
    PORT: z.coerce.number().int().default(4000),
    WEB_ORIGIN: z
      .string()
      .default('http://localhost:3000')
      .transform((v) => v.split(',').map((o) => o.trim().replace(/\/$/, '')).filter(Boolean)),
    // Vercel puts exactly one proxy in front of the app.
    TRUST_PROXY: z.coerce.number().int().min(0).default(process.env.VERCEL ? 1 : 0),
    // Added to the real number of players on the home page. 0 shows only real players.
    LIVE_COUNT_BASE: z.coerce.number().int().min(0).default(1248),
    ROOM_TTL_DAYS: z.coerce.number().positive().default(7),
  })
  .refine((c) => c.AI_PROVIDER === 'mock' || c.GEMINI_API_KEY, {
    path: ['GEMINI_API_KEY'],
    message: 'is empty. Add a key, or set AI_PROVIDER=mock to try the game without one',
  })
  .refine((c) => !process.env.VERCEL || !c.DATABASE_URL.startsWith('pglite:'), {
    path: ['DATABASE_URL'],
    message: 'must be a Postgres address on Vercel, which has no disk to keep a local database on',
  });

export function loadConfig() {
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const list = parsed.error.issues.map((issue) => `  ${issue.path.join('.')} ${issue.message}`).join('\n');
    throw new Error(`Check the settings (backend/.env, or Environment Variables on Vercel):\n${list}`);
  }
  return parsed.data;
}
