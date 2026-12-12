# Engineering notes

Implementation and design details for [Ilm Se Roshan Pakistan](../README.md).

## Technology Stack

| Layer | Choice | Why |
| --- | --- | --- |
| Framework | **Next.js 16.3.4** (App Router, Turbopack) | Server Components for instant static pages, one Route Handler for the only server-side secret. |
| UI runtime | **React 19.2.8** | `useSyncExternalStore` for reading `localStorage` without an effect. |
| Language | **TypeScript 5** (`strict`) | The AI returns untyped JSON; the type system is where that gets contained. |
| Styling | **Tailwind CSS v4** (CSS-first) | Theme tokens live in `app/globals.css` under `@theme` — there is no `tailwind.config.js`. |
| Type face | **Lexend** (headings) + **Geist** (body/mono) | Lexend was designed to raise reading proficiency, which is exactly this audience. |
| AI gateway | **OpenRouter** via the **`openai` SDK v7** | One OpenAI-compatible endpoint in front of many models, so failover is a loop over model names. |
| Icons | Local inline SVG (`components/icons.tsx`) | A few hundred bytes, zero runtime, no emoji. |
| Lint | **ESLint 9** flat config (`eslint-config-next`) | Catches React 19 rules such as `react-hooks/set-state-in-effect`. |
| Hosting | **Vercel** | Zero-config for the Next.js preset; the tutor route runs as a serverless function. |

There is intentionally **no database, no auth provider, and no analytics**. Every
dependency that is not `next`, `react`, `react-dom`, or `openai` is a dev tool.

## System Architecture

```
                          ┌──────────────────────────────┐
   Browser                │  Server (Vercel / next dev)  │        Upstream
 ───────────              └──────────────────────────────┘      ────────────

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

### Where the important decisions live

| File | Responsibility |
| --- | --- |
| `app/api/tutor/route.ts` | The tutor API entry point. Rate limits, validates input, translates typed errors into student-facing messages. |
| `lib/openrouter.ts` | Server-only OpenRouter client. Model failover chain, timeout, and mapping of HTTP 401/402/403/408/429 to typed error codes. |
| `lib/tutor.ts` | Shared contract and trust boundary. Subjects, `TutorLesson`, `parseTutorLesson`, the error-message table, option shuffling. Imported by both server and client. |
| `lib/quiz.ts` | Deterministic 25-question bank (five per subject) plus the local answer key and round builder. |
| `lib/progress.ts` | `localStorage` store — parse-on-read, cached snapshot for `useSyncExternalStore`, and `summarise()` for the report. |
| `lib/site.ts` | Site name, tagline, nav links, repository URL. Shared by header, footer, and metadata. |
| `components/site-header.tsx` | Sticky nav. The one Client Component in the chrome, because the active item needs `usePathname`. |
| `components/mcq-option.tsx` | One answer choice, shared by the tutor and the quiz so both read identically. |
| `app/globals.css` | The entire design system: `pk-*` green scale, clay shadows, light/dark tokens, focus ring, reduced motion, and the shared component vocabulary (`.btn`, `.card`, `.eyebrow`, `.medallion`, `.track`) every route styles itself from. |

### Server / client split

Pages that need URL params or metadata stay Server Components and pass plain
values into a sibling `*-client.tsx`. That keeps `useSearchParams()` — which
suspends — out of the critical path, so the tutor form paints immediately.

The assessment page reads `localStorage` through `useSyncExternalStore`, so the
first client render matches the server's empty output, clearing history
re-renders without imperative state, and a write in another tab is picked up for
free.

### Design system

`app/globals.css` is the whole design system — there is no UI dependency and no
`tailwind.config.js`. Three layers:

| Layer | Contents |
| --- | --- |
| `@theme` | The `pk-*` scale, anchored on the flag green `#01411C` at `pk-900`. A three-step radius scale (`control` 14px, `card` 20px, `panel` 24px) so a button and the card holding it never look like two different kits. One shared easing, `--ease-clay`, deliberately overshoot-free — this is a school app, not a toy. |
| `@theme inline` | Light/dark tokens (`background`, `surface`, `hairline`, `muted`) and `--shadow-clay`, an inset top highlight plus two cast shadows tinted with the flag green rather than neutral black, re-mixed per colour scheme. |
| `@layer components` | The vocabulary every route styles itself from: `.btn` (+ `-lg`, `-primary`, `-secondary`, `-outline`, `-quiet`), `.card` (+ `-pad`, `-accent`, `-lift`), `.eyebrow`, `.medallion`, `.track` / `.track-fill`. |

The component layer exists because the routes had already drifted — three
radii and two hover treatments for the same primary action. One class per intent
makes a system-wide change a one-line edit, and because the utilities layer beats
the components layer, a local exception (the amber weak-area bars on the report)
is still just a utility.

Two fonts: **Lexend** for `h1`–`h4`, **Geist** for body and mono. Lexend was
designed to raise reading proficiency, which is precisely this audience. The
heading rule lives in `@layer base` so `font-sans` / `font-mono` can still win.

Accessibility is in the system rather than bolted on: `.btn` starts at a 44px
minimum target, one `:focus-visible` ring is declared globally, and a
`prefers-reduced-motion` block collapses every duration in the app — safe to do
wholesale because no state is conveyed by motion.

## How It Works

### 1. The student asks

From the home page they either click a subject card — which opens
`/tutor?subject=Science` — or go straight to the tutor and type a topic. The
topic field is capped at 120 characters and shows a live counter.

### 2. The server generates a lesson

`POST /api/tutor` with `{ "topic": "Pendulum", "subject": "Science" }`:

1. **Rate limit first**, before the body is even parsed, so a stuck client cannot
   drain the AI quota — 12 requests per minute per IP.
2. **Validate** the topic (non-empty, trimmed, truncated) and the subject
   (unknown values are dropped rather than forwarded).
3. **Generate**, walking the model chain until one model returns a usable lesson.
4. **Validate again.** The model's JSON is re-parsed field by field. A malformed
   reply becomes a typed error, never a broken screen.
5. **Shuffle** each question's options so the answer is not always first.

Success is a flat payload — not nested under a `lesson` key, so a client narrows
on `ok` and then reads the fields directly:

```json
{
  "ok": true,
  "model": "openrouter/free",
  "topic": "Pendulum",
  "explanation": "Pendulum ek aisi cheez hai jo...",
  "keyPoints": [
    "Pendulum aage peeche jhoolta hai kyunke gravity usay wapas kheenchti hai.",
    "Ek poore chakkar ka waqt time period kehlata hai."
  ],
  "example": "Ghar ki deewar par lagi purani ghari ka pendulum...",
  "vocabulary": [
    { "word": "Time period", "meaning": "Ek poora jhoola mukammal karne ka waqt." }
  ],
  "mcqs": [
    {
      "question": "Pendulum ka time period kis par depend karta hai?",
      "options": ["Bob ka wazan", "String ki lambai", "Bob ka rang", "Hawa"],
      "correctIndex": 1,
      "explanation": "Time period sirf lambai aur gravity par depend karta hai."
    }
  ],
  "nextLesson": { "title": "Simple Harmonic Motion", "why": "..." }
}
```

`explanation` and `mcqs` are the guaranteed teaching payload. `keyPoints`,
`example`, and `vocabulary` are requested on every call and validated when they
arrive, but they degrade to empty rather than failing the request — a free model
that skipped the glossary has still produced a usable lesson, and the UI simply
omits that section instead of costing the student the whole thing.

Failure is the same envelope inverted — `{ ok: false, code, error }` — where
`code` is one of `BAD_INPUT`, `MISSING_KEY`, `NO_CREDITS`, `RATE_LIMITED`,
`UNAUTHORIZED`, `TIMEOUT`, `BAD_SHAPE`, `UPSTREAM`, and `error` is already
translated for the student. A `detail` field carrying the raw upstream text is
added **in development only**, so a deployed app never shows a judge (or a child)
a message about account credits.

### 3. The student practises

The three MCQs answer in place. Picking an option locks the question and reveals
the correct row with an explanation. Correctness is never carried by colour
alone — there is an icon and a text label too.

### 4. The quiz scores them

`/quiz` builds a five-question round from the local bank, scoped to one subject
or all five. Rounds are built on interaction rather than during render, because
`buildRound` shuffles and a server render would not match the client. Each answer
is stored with its subject and topic.

### 5. The report closes the loop

`summarise()` groups every stored answer by `subject/topic`, splits at 70% into
strong and weak, sorts strong descending and weak ascending, and takes the
weakest topic as the recommended next lesson — which links straight back into the
tutor with both params filled in. History is capped at the 25 most recent
attempts and every read re-validates the stored shape, so a hand-edited entry
cannot crash the report.

## AI Integration

**Gateway.** OpenRouter, called through the official `openai` SDK by pointing
`baseURL` at `https://openrouter.ai/api/v1`. Requests send `HTTP-Referer` and
`X-Title` for dashboard attribution.

**Model chain.** Tried in order, all zero-cost so the app runs on an account with
no purchased credits:

```ts
export const DEFAULT_MODELS = [
  "openrouter/free",
  "nvidia/nemotron-3-super-120b-a12b:free",
] as const;
```

`OPENROUTER_MODEL` prepends a model of your choice to that list. Free endpoints
rate-limit aggressively and have a daily cap, which is exactly why the chain
exists — during testing, the models took turns answering.

**Prompting.** One system prompt in `lib/openrouter.ts` does the teaching work,
sent with `response_format: { type: "json_object" }`, `temperature: 0.4`,
`max_tokens: 3000`, and a per-request timeout within a hard overall deadline. It has five parts, and each one
exists because of a failure seen in testing:

| Block | What it fixes |
| --- | --- |
| **Persona** | "You are Ustaad Sahib… you are NOT an encyclopedia." Left generic, the models return the article *about* the idea instead of the lesson. |
| **LANGUAGE** | Free models write Roman Urdu by ear. The block names each error with a corrected pair: gender agreement (*yeh kitab acchi hai*, not *acha hai*), oblique plurals (*kitabon mein*, not *kitab mein*), the respectful aap form with `-ein` imperatives (*karein*, *dekhein*), verb-final word order, and a banned list of regional, Punjabi, and slang words. |
| **HOW TO TEACH** | Forces short bilingual sentences, a definition for every hard word, everyday Pakistani grounding (cricket, roti, the bazaar, load-shedding), rhetorical questions, and numbered steps. |
| **TOPIC RULES** | Per-subject instructions the user prompt asks the model to select before writing: a poet gets the poetry and its *paighaam* rather than birth dates; science and mathematics are worked step by step; Islamiat keeps the durood ("Nabi Kareem ﷺ"), gives context before ruling nothing — no fatwa, no maslak disputes; Urdu as a subject uses formal textbook terms (*ism*, *fail*, *sifat*, *wahid*, *jama*); literature teaches themes and the *sabaq*, not the author's life story. |
| **OUTPUT + self-check** | Maps each of the six student-visible sections to its JSON key, forbids empty or placeholder sections, and ends with a re-read pass: fix agreement, drop regional words, confirm every imperative is in the aap form. |

The response shape is declared once as a TypeScript literal (`RESPONSE_SHAPE`)
and `JSON.stringify`-ed into the prompt, so the contract the model is shown and
the contract `parseTutorLesson` enforces can be compared in one place.

**Never trust the model.** Everything a model returns passes through
`parseTutorLesson`, which:

- requires a non-empty top-level `explanation` — this is the only hard field;
- requires each MCQ to have a question and exactly four non-empty options;
- tolerates `correctIndex` arriving as `1`, `"B"`, or `"2"` and normalises it;
- accepts either key name for a glossary entry (`word`/`term`,
  `meaning`/`definition`), because models label those inconsistently;
- joins an `example` that arrived as an array instead of discarding it;
- caps `keyPoints`, `vocabulary`, and `mcqs` so one chatty reply cannot flood the
  page, and drops unusable items rather than failing the lesson;
- defaults a missing `nextLesson` instead of rendering `undefined`;
- returns `null` on anything unusable, which the route turns into a typed error.

**Failure handling.** Errors are classified before they are retried. A 429 or a
malformed reply moves to the next model; `MISSING_KEY`, `UNAUTHORIZED`, and
`BAD_INPUT` fail immediately, because no other model can fix a bad key. OpenRouter
can also answer HTTP 200 with `{ error: { message } }` and no `choices` array at
all — that case is detected and its message surfaced into the server log instead
of throwing a `TypeError` mid-failover.

**Key handling.** `OPENROUTER_API_KEY` is read only inside `lib/openrouter.ts`,
which is imported only by the Route Handler. No page, layout, or Client Component
can reach it, and it is never inlined into the bundle.

**Known limits of the free tier.** Every rule in the ACCURACY block was written
against a real reply, and the prompt measurably lifts output quality — but a
zero-cost model is still a zero-cost model. Testing the same topic repeatedly
showed three residual failure modes:

| Observed | Mitigation |
| --- | --- |
| Invented Roman Urdu spellings and mis-used words (a pendulum rod called a *sooti*, *mushtamil* used to mean "depends on"). | Named with corrections in the prompt, plus explicit permission to fall back to simple English for any clause the model cannot write confidently. Reduced, not eliminated. |
| Fabricated quotations and poem contents when asked about a specific named nazm. | The POET and LITERATURE rules now forbid quoting unless certain and require teaching the theme instead. Verified fixed on both models tested. |
| Worked examples that contradicted the rule stated above them. | A self-check step requiring the example's numbers to agree with the rule. Verified fixed. |

Because the first of those cannot be fully prompted away, every lesson closes with
a line telling the student that the lesson was generated by AI and to check a date,
couplet, or name against their own book before an exam. That is the honest design
for a study aid, and it teaches the right habit regardless.

## Future Roadmap

| Stage | Item | Why it matters |
| --- | --- | --- |
| Next | **Urdu-script mode** | A toggle between Roman Urdu and نستعلیق for students who read Urdu script more comfortably than Roman. |
| Next | **Streamed explanations** | Stream the lesson token by token so the first sentence appears in ~1s instead of after the whole JSON object. |
| Next | **Wider quiz bank** | 25 questions is enough to prove the loop; a real bank needs grade-tagged coverage per board chapter. |
| Later | **Grade selector** | Grades 5–10 currently share one prompt. Passing the grade would tighten vocabulary and worked examples. |
| Later | **Offline-first PWA** | A service worker would make the quiz and report usable with no connection at all — the common case on a metered phone. |
| Later | **Optional accounts** | Progress is device-local by design. An opt-in sync would let a student switch phones without losing their report. |
| Later | **Teacher view** | One class code, an aggregate weak-topic list, and no student-level surveillance. |
| Later | **Voice input and TTS** | Ask by speaking and hear the explanation — the biggest accessibility win for a student who reads slowly. |
| Later | **Real evaluation harness** | A fixed topic set scored against rubric checks, so a prompt change can be measured instead of eyeballed. |
