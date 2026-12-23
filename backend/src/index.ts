import express from 'express';
import { boot } from './boot.js';

/** Entry point for Vercel, which calls the exported app for each request. Locally, local.ts runs instead. */
const app = express();
app.disable('x-powered-by');

let ready: ReturnType<typeof boot> | undefined;
app.use(async (req, res) => {
  try {
    ready ??= boot();
    (await ready).app(req, res);
  } catch (err) {
    ready = undefined; // Try again on the next request.
    console.error(err);
    res.status(503).json({ error: 'The game server is not set up yet. Check its environment variables and logs.' });
  }
});

export default app;
