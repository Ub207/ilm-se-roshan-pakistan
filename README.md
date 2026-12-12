# Ilm Se Roshan Pakistan

A bilingual practice app for students in Pakistan. It explains school topics in simple English and Roman Urdu, lets students answer practice questions, and shows them what to study next.

[Open the demo](https://ilm-se-roshan-pakistan.vercel.app/) · [Try the Grade 5 fractions lesson](https://ilm-se-roshan-pakistan.vercel.app/fractions) · [Read the engineering notes](docs/engineering.md)

**Status:** Alibaba Cloud Hackathon prototype, not a school-wide learning platform or a substitute for a teacher.

## Try it in two minutes

1. **[Fractions](https://ilm-se-roshan-pakistan.vercel.app/fractions):** Choose 3/4, compare the circle, bar and number line, then answer three questions. No AI key is needed.
2. **[Quiz](https://ilm-se-roshan-pakistan.vercel.app/quiz):** Pick a subject or take a mixed round. The app uses a local 25-question bank to score five answers and explain each result.
3. **[Progress report](https://ilm-se-roshan-pakistan.vercel.app/assessment):** See which topics were strong or weak and follow the suggested next lesson. Use the same browser as the quiz.
4. **[AI tutor](https://ilm-se-roshan-pakistan.vercel.app/tutor?subject=Science):** Try a topic such as “Pendulum.” When the model is available, the tutor returns an explanation, practice questions and a suggested next topic.

The visual lesson, quiz and report don't call the AI provider. Progress is stored per browser, not synced to an account. AI tutor requests send the topic and selected subject to OpenRouter. Avoid entering student names or other personal information, and check AI-generated facts against course materials.

## Run locally

Use Node.js 20.9 or newer and npm 10 or newer.

```bash
git clone https://github.com/Ub207/ilm-se-roshan-pakistan.git
cd ilm-se-roshan-pakistan
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Optionally copy `.env.example` to `.env.local` and fill in the server-only `OPENROUTER_API_KEY` to enable AI lessons. Keep real keys out of Git. The default model chain is subject to availability and quota; don't rely on it for a scheduled classroom session. An optional `OPENROUTER_MODEL` is tried first. Set `NEXT_PUBLIC_SITE_URL` to your actual origin when deploying.

```bash
npm run lint
npm run build
npm start
```

## What this demonstrates

- **Student experience:** Interactive SVG diagrams, short bilingual explanations and immediate feedback.
- **Application design:** Next.js App Router, React, TypeScript and Tailwind CSS, with no database required for the prototype.
- **AI integration:** A server-side route to OpenRouter that validates model responses and lets students continue to the visual lesson or quiz if AI is unavailable.

For a school or tutoring centre, a practical next step is a teacher-reviewed pilot with one grade and one topic. A wider rollout would need curriculum coverage, content review, and agreed privacy and availability requirements. [Contact Ubaid Ur Rahman](https://github.com/Ub207) about a pilot or custom lesson.
