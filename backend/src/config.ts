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
    TRUST_PROXY: z.coerce.number().int().min(0).default(0),
    ROOM_TTL_DAYS: z.coerce.number().positive().default(7),
  })
  .refine((c) => c.AI_PROVIDER === 'mock' || c.GEMINI_API_KEY, {
    path: ['GEMINI_API_KEY'],
    message: 'is empty. Add a key, or set AI_PROVIDER=mock to try the game without one',
  });

export function loadConfig() {
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    console.error('Check backend/.env:');
    for (const issue of parsed.error.issues) console.error(`  ${issue.path.join('.')} ${issue.message}`);
    process.exit(1);
  }
  return parsed.data;
}
