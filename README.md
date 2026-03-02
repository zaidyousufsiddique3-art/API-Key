# Travel B2B Agent (Hotelbeds TEST)

Simple Next.js (App Router) example that acts like a B2B travel agent and searches Hotelbeds TEST APIs.

Prerequisites

- Node 18+
- Set environment variables (see `.env.example`)

Setup

```bash
npm install
cp .env.example .env
# Edit .env and paste HOTELBEDS_API_KEY and HOTELBEDS_API_SECRET
npm run dev
```

Open http://localhost:3000

Run authentication test script

```bash
npm run auth-test
```

Deploy to Vercel

- Create a new Vercel project from this repository.
- Set environment variables in Vercel: `HOTELBEDS_API_KEY`, `HOTELBEDS_API_SECRET`, `HOTELBEDS_ENV` (default `test`).
- Deploy; Vercel will run `npm run build` and `npm start`.

Notes

- The app uses test endpoints by default.
- If Hotelbeds content (images) are not available in test, the UI will show text-only results.
- This example keeps credentials in environment variables and server-side API routes; do not expose them in the browser.
