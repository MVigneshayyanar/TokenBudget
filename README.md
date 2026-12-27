# Token Budget

A party game. Everyone sees the same answer and has to write a question that makes the AI reply with it, using the fewest tokens.

**[Play it here](https://tokenbudget.reversun.com)**. It is free, with no app and no sign-up. New to it? Read [how to play](https://tokenbudget.reversun.com/how-to-play).

- `frontend/`: Next.js 16, React 19
- `backend/`: Node, Express, Postgres, Gemini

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
| `LIVE_COUNT_BASE` | Added to the real number of players on the home page (1248 by default), drifting up and down by up to about 15%. It fades out between 1,000 and 3,000 real players. `0` shows only real players. |
| `GEMINI_MODEL` | Every player in every team uses this one model. |

## Rules in code

They live in `backend/src/rules.ts`.

- Most rounds solved wins. A tie goes to fewer tokens. Still level means a shared rank.
- Each prompt is charged Gemini's own token count for the player's words, right or wrong. The hidden start marker Gemini adds to every text is not charged. If Gemini fails, nothing is charged.
- A question that contains the answer (also misspelt, split up or reversed) is blocked and not charged.
- A reply that lists several answers does not count as a match.
- 10 questions per player per round.
- During a round, players can see what the AI replied to the others, but not what the others asked.
- If the owner leaves, or has been away for two minutes, the team goes to the earliest joiner who is present.
- A team has a name, which defaults to "(owner)’s team". It is private or public. Public teams with someone in them are listed on the home page. The code works for both.

## Solo game

One player, five general knowledge answers, two minutes each. Everyone gets the same five on the same day, and missing one ends the game. It can be played once a day (midnight in India, set by `SOLO.timeZone` in `rules.ts`). There are no accounts, so the limit is per browser: clearing its data allows another go. Solo players see other people's AI replies without names, and only replies that at least two people got.
- Gemini writes its own question for each answer and has to answer it correctly first, so every round can be won. That question is shown after the round.

## Put it online

Both halves go on Vercel, as two projects made from this one repository. Start with the backend.

**1. Backend project.** Set the root directory to `backend`. The other build settings come from `vercel.json`. Add these environment variables:

| Name | Value |
| --- | --- |
| `DATABASE_URL` | Neon's pooled connection string |
| `GEMINI_API_KEY` | your key |
| `AI_PROVIDER` | `gemini` |
| `WEB_ORIGIN` | the frontend address, such as `https://your-site.vercel.app` |

Open `/api/health` on the backend address. It should say `"ok":true,"demo":false`.

**2. Frontend project.** Set the root directory to `frontend` and add `NEXT_PUBLIC_API_URL` with the backend address. Redeploy after changing it, because it is built into the site.

Both `vercel.json` files choose Singapore (`sin1`). If your database is in another region, change the backend's to match, or every request will be slow.

## Search and sharing

- The address, name and description of the site are in `frontend/lib/site.ts`. Change `SITE` there if the game moves, and add the old address to the redirects in `frontend/next.config.ts`.
- Each public page passes its title and description to `about()`. Pages that don't, such as a team's game, stay out of search.
- The pages to read are in `frontend/app/(read)`. A new one also needs a line in `PAGES`, which feeds the links and the sitemap.
- Change `UPDATED` only when the words on those pages really change.
- The token counts on the pages were measured with Gemini 3.5 Flash-Lite. Measure them again if you change `GEMINI_MODEL`.
- Google's terms for Gemini (March 2026) don't allow apps aimed at people under 18, so nothing on the site speaks to schools or children.

## How it stays live without a permanent server

Vercel starts and stops copies of the backend as needed, so nothing important is kept in memory. Deadlines are stored in Postgres. Each player's screen asks for the latest state about once a second, and whichever request first notices that time is up moves the room along under a row lock. The code is in `backend/src/game.ts`.

Teams, names and prompts are deleted after `ROOM_TTL_DAYS` (7 by default).

## Check it

```
cd backend && npm test && npm run typecheck
cd frontend && npm run build
```
