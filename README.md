# Token Budget

A party game. Everyone sees the same answer and has to write a question that makes the AI reply with it, using the fewest tokens.

- `frontend/`: Next.js 16, React 19
- `backend/`: Node, Express, Socket.IO, Postgres, Gemini

## Run it

You need Node 22 or newer. Use two terminals:

```
cd backend
npm install
npm run dev
```

```
cd frontend
npm install
npm run dev
```

Open http://localhost:3000. To try several players on one computer, use a different browser or a private window for each.

`backend/.env` holds the settings (copy `.env.example` if it is missing).

| Setting | What to put there |
| --- | --- |
| `DATABASE_URL` | Neon's **pooled** connection string. `pglite:./.data/db` runs a local file database instead. Tables are created on first start. |
| `AI_PROVIDER` | `gemini` for real games. `mock` is an offline demo with 10 fixed answers that ignores the category. |
| `GEMINI_API_KEY` | From https://aistudio.google.com/apikey. Stays on the server. |
| `GEMINI_MODEL` | Every player in every team uses this one model. |

## Rules in code

They live in `backend/src/rules.ts`.

- Most rounds solved wins. A tie goes to fewer tokens. Still level means a shared rank.
- Each prompt is charged Gemini's own token count for the player's words, right or wrong. If Gemini fails, nothing is charged.
- A question that contains the answer (also misspelt, split up or reversed) is blocked and not charged.
- A reply that lists several answers does not count as a match.
- 10 questions per player per round.
- Gemini writes its own question for each answer and has to answer it correctly first, so every round can be won. That question is shown after the round.

## Put it online

The two halves go to different hosts.

**Backend: Render, Railway or Fly.** It keeps round timers and live connections in memory, so it needs one process that stays running. Vercel stops functions after a time limit and may run several copies, which would break games part-way.

| Setting | Value |
| --- | --- |
| Root directory | `backend` |
| Build command | `npm ci --include=dev && npm run build` |
| Start command | `npm start` |
| Health check path | `/api/health` |
| Instances | exactly 1 |

Set `DATABASE_URL`, `GEMINI_API_KEY`, `AI_PROVIDER=gemini`, `WEB_ORIGIN` (the frontend address) and `TRUST_PROXY=1`.

Then open `/api/health`. If `yourIp` is not your own public IP address, raise `TRUST_PROXY` by 1 until it is, and no further. Otherwise all players share one rate limit.

**Frontend: Vercel.** Set the root directory to `frontend` and `NEXT_PUBLIC_API_URL` to the backend address. Redeploy after changing it, because it is built into the site.

Teams, names and prompts are deleted after `ROOM_TTL_DAYS` (7 by default).

## Check it

```
cd backend && npm test && npm run typecheck
cd frontend && npm run build
```
