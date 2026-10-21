# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev       # Turbopack dev server on :3000
npm run build     # Production build: compiles, typechecks, and prerenders every route
npm run start     # Serve the production build
npm run lint      # ESLint 9 flat config (eslint-config-next core-web-vitals + TypeScript)
npx next typegen  # Regenerate route types / next-env.d.ts without a full build
```

- `npm run build` is the fastest complete check — it compiles with Turbopack, runs TypeScript, and prerenders all routes, so it catches type errors and render errors in one pass.
- **Running a single test**: This repo has no test framework installed. To add one, run `npm install --save-dev vitest @testing-library/react` (or your preferred framework), then add a `test` script to `package.json`. Until then, `npm test` does not exist.

## Dev server behavior

- Next 16 permits only **one `next dev` per project directory**. A second invocation refuses to start and prints the existing server's PID instead of picking another port — use the running server, or `taskkill /PID <pid> /F` first.
- Dev logs go to `.next/dev/logs/next-development.log`.
- Turbopack can cache a broken module from a mid-save write and keep reporting a stale error (e.g. `The default export is not a React Component in "/page"`). Confirm the source is fine with `npm run build`, then stop the server, `rm -rf .next/dev`, and restart.

## Architecture

"Ilm Se Roshan Pakistan" is a hackathon-MVP App Router site — an AI learning companion aimed at Pakistani school students (grades 5–10).

Two things shape most edits:

1. **The tutor is the only live AI path.** Everything else is deterministic local data. Quiz questions come from a hardcoded bank, and the assessment report is derived from `localStorage`, not a server.
2. **There is no database and no account system.** Student progress lives in one `localStorage` key, per browser.

### The AI tutor

- `lib/openrouter.ts` — server-only OpenRouter client. Never import from a Client Component; it reads `OPENROUTER_API_KEY`. `generateLesson` walks `DEFAULT_MODELS` (all zero-cost: `openrouter/free` → `nvidia/nemotron-3-super-120b-a12b:free`) until one returns a usable lesson, so a rate-limited or malformed free-tier reply fails over instead of surfacing. The whole chain is bounded by a 30-second deadline (an `AbortController`, with each request's timeout capped by the remaining budget and `maxRetries: 0` so the SDK's own backoff cannot push it past the deadline). `OPENROUTER_MODEL` prepends a forced model. `NON_FAILOVER_CODES` short-circuits the chain for key problems, where retrying cannot help.
- `lib/tutor.ts` — the shared contract, imported by both server and client: `SUBJECTS`/`isSubject`, `TutorLesson`, the `TutorApiResponse` union, `MAX_TOPIC_LENGTH`, `MCQ_COUNT`, and `parseTutorLesson`. That parser is the trust boundary — it revalidates every model response (tolerating `correctIndex` sent as `"B"` or `"2"`, enforcing exactly 4 options) so a bad reply becomes a typed error, not a broken render. It also owns two things the browser depends on: `studentErrorMessage(code)`, the Roman-Urdu translation table the route uses so raw upstream text never reaches a student, and `shuffleMcqOptions()`.
- **Always shuffle generated MCQs.** Every free model tested returns `correctIndex: 0` for all three questions, so an unshuffled lesson is answerable with "always pick A". `lib/openrouter.ts` applies `shuffleMcqOptions` after a lesson validates — deliberately outside `parseTutorLesson`, so validation stays deterministic.

### Quiz and progress

- `lib/quiz.ts` — 25-question bank, five per subject, each with a local `correctIndex` and explanation. This exists so scoring is honest and the quiz works when the free tier is rate limited. `buildRound(scope)` shuffles a copy (never mutates the bank) and draws one question per subject for a mixed round.
- `lib/progress.ts` — the `localStorage` layer plus `summarise()`. Attempts are stored under `irp.quiz-attempts.v1`, capped at 25, and **every read revalidates the shape** so a stale or hand-edited entry cannot crash the report. `summarise()` aggregates answers by `${subject}/${topic}` and splits them at `STRONG_THRESHOLD` (70%); the weakest topic becomes `nextLesson`.

`getAttemptsSnapshot` caches its parsed array against the raw string. Keep that: `useSyncExternalStore` loops forever if `getSnapshot` returns a fresh object each call — which is why `summarise()` runs in a `useMemo` in the component, not inside the snapshot getter.

### Routes

- `app/page.tsx` — landing page, Server Component. Hero, five subject cards each linking to `/tutor?subject=<Subject>`, how-it-works steps, feature grid.
- `app/tutor/page.tsx` + `tutor-client.tsx` — the page is an **async Server Component** reading `?subject=` and `?topic=`; the client sibling owns the form and fetch. Split this way on purpose: `useSearchParams()` would suspend the whole route.
- `app/quiz/page.tsx` + `quiz-client.tsx` — a `setup → playing → done` machine. Rounds are shuffled inside event handlers, never during render, so hydration stays stable.
- `app/assessment/page.tsx` + `assessment-client.tsx` — reads history via `useSyncExternalStore`, not an effect (`react-hooks/set-state-in-effect` is enforced here and will reject the effect-plus-`setState` version).
- `app/error.tsx`, `app/not-found.tsx` — route-level error boundary and 404.

### Chrome and the design system

- `lib/site.ts` — `SITE_NAME`, `SITE_TAGLINE` ("AI-Powered Learning for Every Student in Pakistan"), `SITE_TAGLINE_UR`, `GITHUB_URL`, `NAV_LINKS`. Header, footer, and page metadata all read from here, so renaming a route or the tagline is a one-file change.
- `components/site-header.tsx` — the only Client Component in the chrome, because the active nav item needs `usePathname`. One wrapping flex row reordered with `order-*`: on phones the nav is a full-width 4-column grid of 44px targets below the logo, from `md` up it is inline. Active links get `aria-current="page"`; `isActive` special-cases `/` so it does not match every route, and prefix-matches otherwise so `/tutor?subject=…` stays lit.
- `components/site-footer.tsx` — Server Component. Brand block, feature links derived from `NAV_LINKS`, subject deep links into `/tutor?subject=`, privacy line, repo link.
- `app/globals.css` is the whole design system: the `pk-*` green scale anchored on `#01411c`, `--shadow-clay*`, light/dark tokens, the global `:focus-visible` ring, and a `prefers-reduced-motion` block that collapses every duration. Two fonts — Lexend for `h1`–`h4`, Geist for body — with the heading rule inside `@layer base` so `font-sans`/`font-mono` utilities can still win. `html { scroll-padding-top }` is set there too, because the sticky header would otherwise cover anchor targets (including the skip link's `#main`).
- `components/icons.tsx` — all icons are inline SVG components. No emoji as icons, no icon dependency. `components/mcq-option.tsx` is the one answer row shared by tutor and quiz, so both read identically.

### Content language

Student-facing copy is Roman Urdu mixed with English — button text `Mujhe Samjhao`, headings like `Apna imtihan lein`. Match that register when adding lessons or UI copy. Expect cSpell "unknown word" noise on it; that is intentional.

### Environment

`OPENROUTER_API_KEY` is required for `/tutor`; the rest of the app runs without it. `OPENROUTER_MODEL` and `NEXT_PUBLIC_SITE_URL` are optional. See `.env.example` and `README.md`.

### AGENTS.md note

`AGENTS.md` holds a managed block between `<!-- BEGIN:nextjs-agent-rules -->` and `<!-- END:nextjs-agent-rules -->` that `next dev` rewrites on every start — deleting it from a diff only recreates the uncommitted change, so commit it alongside your work. Because `AGENTS.md` hosts that block, the Next.js agent-file generator skips `CLAUDE.md` entirely (see `node_modules/next/dist/server/lib/generate-agent-files.js:99`), so this file is safe to hand-edit.

## Project layout

```
app/
  layout.tsx            root chrome: fonts, metadata, header, footer, skip link
  page.tsx              home — hero, subjects, how it works, features, benefits, CTA
  globals.css           the whole design system (Tailwind v4 @theme, no config file)
  error.tsx             route-level error boundary
  not-found.tsx         404
  api/tutor/route.ts    the only server route; the only reader of the API key
  tutor/                page.tsx (server, reads params) + tutor-client.tsx
  fractions/            page.tsx (server) + fractions-client.tsx — the Grade 5 visual lesson
  quiz/                 page.tsx (server) + quiz-client.tsx
  assessment/           page.tsx (server) + assessment-client.tsx
components/
  site-header.tsx       sticky nav with an active state
  site-footer.tsx       brand, feature links, subject deep links, privacy line
  mcq-option.tsx        one answer choice, shared by tutor and quiz
  fraction-diagram.tsx  pie, bar and number line for the visual lesson
  icons.tsx             inline SVG set
lib/
  tutor.ts              shared contract + runtime validation (server & client safe)
  openrouter.ts         server-only AI client with model failover
  fractions.ts          the visual lesson's content, in English and Roman Urdu
  quiz.ts               25-question bank, answer key, round builder
  progress.ts           localStorage store + summarise()
  site.ts               site name, tagline, nav links, repo URL
```

### Notes that will save you an hour

- Next 16 allows only **one `next dev` per project directory**. A second call prints the running server's PID instead of picking a new port.
- Dev logs land in `.next/dev/logs/next-development.log` — the AI failover chain logs every model it tried and why each one failed.
- Typed route props (`PageProps<'/tutor'>`, `LayoutProps<"/">`) are **global**; importing them is an error. `params` and `searchParams` are Promises.
- Tailwind v4 is CSS-first. Add tokens to `@theme` in `app/globals.css`; do not create a `tailwind.config.js`.

## Environment Variables

Copy `.env.example` to `.env.local`. `.env.local` is git-ignored; `.env.example` holds placeholders only.

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `OPENROUTER_API_KEY` | **Yes** (for `/tutor`) | — | Server-side OpenRouter credential. Read only in `lib/openrouter.ts`. Never exposed to the browser. |
| `OPENROUTER_MODEL` | No | unset | Prepends one model to the failover chain. A paid model needs credits on the account. |
| `NEXT_PUBLIC_SITE_URL` | No | `http://localhost:3000` | Sent as `HTTP-Referer` for OpenRouter dashboard attribution. Set to the deployed URL in production. |

Only `NEXT_PUBLIC_SITE_URL` carries the `NEXT_PUBLIC_` prefix, and it is a public URL by definition. The key has no prefix, is read in one server-only module, and cannot reach a Client Component.

## Deployment

**Vercel** (recommended — zero config for the Next.js preset):

1. Push to GitHub.
2. On Vercel, **Add New → Project** and import the repository. The Next.js preset is detected; leave the build command and output directory alone.
3. Add the environment variables under **Settings → Environment Variables**:
   - `OPENROUTER_API_KEY` — your key, for Production **and** Preview.
   - `NEXT_PUBLIC_SITE_URL` — the deployed URL, e.g. `https://ilm-se-roshan-pakistan.vercel.app`.
4. Deploy. `/`, `/quiz`, and `/assessment` are served as static HTML; `/api/tutor` runs as a serverless function.

```bash
# or from the CLI
npm i -g vercel
vercel            # preview deployment
vercel --prod     # production
```

**Anywhere else.** Any Node host works: `npm ci && npm run build && npm start` behind a reverse proxy, with the same two environment variables set. Nothing in the app is Vercel-specific — no edge config, no KV, no image optimisation service.

**Deployment checklist**

- [ ] `OPENROUTER_API_KEY` set on the host, not in the repo.
- [ ] `NEXT_PUBLIC_SITE_URL` matches the real origin.
- [ ] `.env.local` is not in the commit (`git check-ignore -v .env.local`).
- [ ] `npm run build` passes locally first.
- [ ] `GET /api/tutor` returns **404** in production — the health endpoint is development-only on purpose, so a deployed app does not advertise which model chain and configuration it is running.

**One caveat worth knowing before a demo.** The model chain is all free-tier, and OpenRouter caps free-model requests per day per account. When that cap is hit every model in the chain returns 429, and the tutor shows its rate-limited message with a link to the quiz instead of failing blank. If you are demoing to a schedule, either add a few credits to the OpenRouter account or set `OPENROUTER_MODEL` to a cheap paid model for the day.

## System architecture diagram

```
                          ┌──────────────────────────────┐
	   Browser                │  Server (Vercel / next dev)  │        Upstream
	 ───────────              └──────────────────────────────┘      ────────

 /  ──────────────── Server Component, static ─┐
 /quiz  ─────────── static shell + client ─────┤   no network, no secrets
 /assessment  ───── static shell + client ─────┘

 /tutor  ────────── Server Component reads ?subject= & ?topic=
      │                    │
      │                    └─> tutor-client.tsx  (form, states, MCQs)
      │                                │
      │  POST { topic, subject }        │
      └────────────────────────────────>│
                                        v
                         app/api/tutor/route.ts
                         1. rate limit  (before body parse)
                         2. validate topic / subject
                         3. delegate ──> lib/openrouter.ts
                                              │  reads OPENROUTER_API_KEY
                                              │  walks the model chain
                                              └──────────────> OpenRouter API
                                                                    │
                         lib/tutor.ts  <── raw JSON ────────────────┘
                         parseTutorLesson() = the trust boundary
                         shuffleMcqOptions() = answer position
                                        │
                         { ok, model, topic, explanation, keyPoints,
                           example, vocabulary, mcqs, nextLesson }
                                        │
      <─────────────────────────────────┘

 localStorage  <──  lib/progress.ts  <──  quiz attempts (per answer:
   "irp.quiz-attempts.v1"                 subject, topic, correct)
        │
        └──> summarise()  ──>  score · strong areas · weak areas · next lesson
```