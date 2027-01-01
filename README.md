# SCAM SHIELD AI

SCAM SHIELD AI is a full-stack scam-detection SaaS application. Paste any suspicious SMS, email, chat message or website link and get a transparent LOW / MEDIUM / HIGH risk assessment with plain-English reasoning, detected red flags and practical safety steps. Signed-in users get a private history and dashboard; pricing covers Free and Premium plans.

## Features

- **Homepage** — clear product explanation, how it works, threat types and calls to action.
- **Scanner** — text area for SMS, email, chat messages or URLs, content-type selector, example messages and a live risk report.
- **Risk report** — risk badge, 0–100 risk score, summary, "Why this message might be a scam", detected signals, safety recommendations, and an honest label showing whether AI or the rule engine produced the result. Never claims 100% accuracy.
- **Accounts** — registration, login and logout; passwords hashed with bcrypt; signed HttpOnly session cookie.
- **History** — searchable, filterable list of past analyses, expandable results and delete.
- **Dashboard** — totals, risk breakdown, 7-day activity, top categories, recent scans and plan usage.
- **Pricing** — Free (10 analyses/month) and Premium (unlimited); signed-in users can request a Premium upgrade.

## Tech stack

- **Backend:** Node.js (ES modules) + Express 5, helmet, express-rate-limit, zod, JWT cookie auth (jsonwebtoken + bcryptjs), SQLite file via sql.js
- **Frontend:** React 19 + Vite, React Router, plain CSS (responsive desktop, tablet and mobile)
- **Single server:** Express serves the built client from `dist/` and the `/api` endpoints on `0.0.0.0:$PORT`

## Local run

Requires Node.js 22+ (the Docker image uses the current Node 26 LTS Alpine image).

```bash
npm install
npm run build
npm start        # http://localhost:3000
npm test         # API test suite
```

## AI provider configuration

The analyzer tries configured providers in this order and uses the first one that returns valid JSON:

| Variable | Provider | Notes |
| --- | --- | --- |
| `GROQ_API_KEY` | Groq | Free tier at console.groq.com. Model override: `GROQ_MODEL` (default `llama-3.3-70b-versatile`). |
| `OPENAI_API_KEY` | OpenAI | Model override: `OPENAI_MODEL` (default `gpt-4o-mini`); base URL override: `OPENAI_BASE_URL`. |
| `OPENROUTER_API_KEY` | OpenRouter | Free models available. Model override: `OPENROUTER_MODEL` (default `meta-llama/llama-3.3-70b-instruct:free`). |
| `GEMINI_API_KEY` | Google Gemini | Free tier at aistudio.google.com. Model override: `GEMINI_MODEL` (default `gemini-2.0-flash`). |
| `POLLINATIONS_API_KEY` | Pollinations | Free API key at enter.pollinations.ai. Checked last so keys for other providers win. Model override: `POLLINATIONS_MODEL` (default `openai-fast`). |

No key is needed to try the app: with no provider key set, it calls Pollinations' free keyless endpoint. Its anonymous tier is quota-limited per network (for example 30 requests per day), so when that quota is exhausted the app transparently falls back to the built-in rule-based analyzer and labels the result `Rule-based analysis`. Adding any key above makes live AI analysis reliable.

Other variables:

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | Server port |
| `DATA_DIR` | `./data` | Directory for the SQLite database and generated session secret |
| `JWT_SECRET` | auto-generated | 16+ character secret for signing session cookies; when unset, a random secret is generated once and stored in `data/session-secret.txt` |
| `NODE_ENV` | – | Set to `production` in deployment |

On AppJet hosting, add variables in **Settings → Environment variables**, then redeploy the app.

## Data and privacy

- Passwords are hashed with bcrypt and never stored in plaintext.
- Session cookies are `HttpOnly`, `SameSite=Lax` and `Secure` in production.
- The SQLite database lives in `DATA_DIR` (`data/scamshield.sqlite`).
- On the AppJet Free plan there is no persistent disk, so the database lives in the app's temporary writable layer and can reset if the app is recreated. Persistent disks are a paid-plan feature (Settings → Billing).

## Plans

- **Free:** 10 analyses per month.
- **Premium:** unlimited analyses. The pricing button records an upgrade request for follow-up; no payment processor is connected.

## API overview

- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- `POST /api/analyze` (public; saved to history when signed in)
- `GET /api/analyses`, `GET /api/analyses/:id`, `DELETE /api/analyses/:id`
- `GET /api/dashboard`
- `POST /api/billing/upgrade-request`

## Disclaimer

SCAM SHIELD AI provides risk guidance only and never guarantees 100% scam detection accuracy. Always verify unexpected requests through official channels.
