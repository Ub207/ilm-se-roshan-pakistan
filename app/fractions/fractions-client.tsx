"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

import {
  ArrowRightIcon,
  BookIcon,
  BoltIcon,
  CheckIcon,
  CrossIcon,
  RetryIcon,
} from "@/components/icons";
import {
  FractionBar,
  FractionDiagram,
  FractionNumberLine,
} from "@/components/fraction-diagram";
import { McqOption, OPTION_LETTERS } from "@/components/mcq-option";
import {
  FRACTION_EXAMPLES,
  NUMERATOR_DENOMINATOR,
  ROTI_EXAMPLE,
  SELF_MADE,
} from "@/lib/fractions";
import { gradeLabel, type QuizQuestion } from "@/lib/quiz";
import { saveAttempt, type AttemptAnswer } from "@/lib/progress";
import { shuffleMcqOptions } from "@/lib/tutor";

type Phase = "explore" | "quiz" | "done";

/**
 * The three practice questions.
 *
 * They are `QuizQuestion`s — the same shape the bank in `lib/quiz.ts` uses — so
 * the answers can be handed straight to `saveAttempt` and land in the progress
 * report beside the ordinary quiz answers, under the same "Fractions" topic.
 *
 * `correctIndex` below is the index into `options` as written here; the shuffle
 * in `buildQuestions` moves it to wherever the answer ends up.
 */
const FRACTION_QUESTIONS: readonly QuizQuestion[] = [
  {
    id: "frac-q1",
    subject: "Mathematics",
    topic: "Fractions",
    question:
      "Circle 4 barabar hisson mein toota hai aur 1 hissa rang hai. Yeh fraction kitna hai?",
    options: ["1/4", "1/2", "3/4", "2/4"],
    correctIndex: 0,
    explanation:
      "4 hisson mein se sirf 1 rang hai — is liye 1/4. Yaad rakhein: upar wala number rang hisson ki tadaad hai, neeche wala kul barabar hisson ki.",
  },
  {
    id: "frac-q2",
    subject: "Mathematics",
    topic: "Fractions",
    question:
      "Circle 4 barabar hisson mein toota hai aur 3 hisse rang hain. Yeh fraction kitna hai?",
    options: ["3/4", "1/4", "1/3", "2/3"],
    correctIndex: 0,
    explanation:
      "4 hisson mein se 3 rang hain — is liye 3/4. Khali sirf 1 hissa bacha hai, aur 3/4 + 1/4 = poora 1.",
  },
  {
    id: "frac-q3",
    subject: "Mathematics",
    topic: "Fractions",
    question:
      "Aap ke paas 8 barabar tukde hain. Aap ne 2 tukde kha liye. Kitne tukde bache?",
    options: ["6 tukde", "4 tukde", "2 tukde", "8 tukde"],
    correctIndex: 0,
    explanation:
      "8 mein se 2 kha liye to 6 bache. 6/8 ko chhota karne par 3/4 ban jata hai.",
  },
];

/**
 * The questions are answered in a fixed order, but the *options* are shuffled
 * so the answer is not always in the same place.
 *
 * The shuffle runs in the click handler, never during render: the server render
 * and the first client render must produce the same markup, or React reports a
 * hydration mismatch. Same rule as `buildRound` in the ordinary quiz.
 */
function buildQuestions(): QuizQuestion[] {
  return FRACTION_QUESTIONS.map((question) => {
    const shuffled = shuffleMcqOptions({
      question: question.question,
      options: question.options,
      correctIndex: question.correctIndex,
      explanation: question.explanation,
    });

    return {
      ...question,
      options: shuffled.options,
      correctIndex: shuffled.correctIndex,
    };
  });
}

export default function FractionsClient() {
  const [phase, setPhase] = useState<Phase>("explore");
  const [denominator, setDenominator] = useState(2);
  const [shaded, setShaded] = useState<number[]>([0]);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [picks, setPicks] = useState<Record<number, number>>({});
  const [index, setIndex] = useState(0);

  /*
   * Focus targets for the three phases.
   *
   * Each phase replaces the whole subtree, so without an explicit target the
   * keyboard focus falls back to <body> and a keyboard user has to Tab from
   * the top of the document again. `tabIndex={-1}` puts an element in the
   * programmatic-focus path without adding a stop to the tab order.
   */
  const exploreHeadingRef = useRef<HTMLHeadingElement>(null);
  const quizFieldsetRef = useRef<HTMLFieldSetElement>(null);
  const resultHeadingRef = useRef<HTMLHeadingElement>(null);
  const isFirstRender = useRef(true);

  const numerator = shaded.length;

  /**
   * The preset that matches what is on screen, if any. When the student has
   * shaded the parts themselves, the diagram is their own fraction and the
   * generic wording is used instead.
   */
  const matched = FRACTION_EXAMPLES.find(
    (item) =>
      item.numerator === numerator && item.denominator === denominator,
  );

  const correctCount = questions.filter(
    (question, position) => picks[position] === question.correctIndex,
  ).length;
  const percent =
    questions.length === 0
      ? 0
      : Math.round((correctCount / questions.length) * 100);
  const firstWrong = questions.find(
    (question, position) => picks[position] !== question.correctIndex,
  );

  /**
   * What the live region reads out when the result is ready.
   *
   * It carries the score and the grade, not the "Result" heading — the heading
   * is what the focus lands on, and repeating it here would announce the same
   * thing twice.
   */
  const announcement =
    phase === "done"
      ? `${correctCount} mein se ${questions.length} sahi. ${percent}%. ${gradeLabel(percent)}`
      : "";

  /**
   * Keep the keyboard somewhere sensible when the phase changes.
   *
   * The three phases are three different subtrees, so the focused element is
   * unmounted on every transition and focus would otherwise drop to <body>.
   * The first render is skipped: focusing on load would scroll the page for
   * no reason.
   */
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    if (phase === "quiz") quizFieldsetRef.current?.focus();
    else if (phase === "done") resultHeadingRef.current?.focus();
    else exploreHeadingRef.current?.focus();
  }, [phase]);

  /** Pick a preset: set the denominator and shade the first `n` parts. */
  function selectExample(id: string) {
    const preset = FRACTION_EXAMPLES.find((item) => item.id === id);
    if (!preset) return;

    setDenominator(preset.denominator);
    setShaded(
      Array.from({ length: preset.numerator }, (_, position) => position),
    );
  }

  /** Shade or unshade one part of the pie. */
  function toggleSector(sectorIndex: number) {
    setShaded((prev) =>
      prev.includes(sectorIndex)
        ? prev.filter((value) => value !== sectorIndex)
        : [...prev, sectorIndex].sort((a, b) => a - b),
    );
  }

  /**
   * Start the practice round.
   *
   * The questions are built here rather than during render, because
   * `shuffleMcqOptions` is random and the server render would not match the
   * client. Same rule as `buildRound` in the ordinary quiz.
   */
  function startQuiz() {
    setQuestions(buildQuestions());
    setPicks({});
    setIndex(0);
    setPhase("quiz");
  }

  function finish() {
    const answers: AttemptAnswer[] = questions.map((question, position) => ({
      questionId: question.id,
      subject: question.subject,
      topic: question.topic,
      correct: picks[position] === question.correctIndex,
    }));

    saveAttempt({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      scope: "Mathematics",
      at: new Date().toISOString(),
      answers,
    });
    setPhase("done");
  }

  if (phase === "explore") {
    return (
      <div className="space-y-4">
        {/*
          The live region lives in every phase, so it is already registered
          with the assistive technology before its text changes. `sr-only` is
          absolutely positioned, so it takes no space and does not disturb the
          `space-y-4` spacing of the sections below it.
        */}
        <div
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className="sr-only"
        >
          {announcement}
        </div>
        <section className="card card-pad">
          <p className="eyebrow">
            <BoltIcon className="h-4 w-4" />
            Visual lesson
          </p>
          <h2
            ref={exploreHeadingRef}
            tabIndex={-1}
            className="mt-1.5 text-lg font-semibold"
          >
            Kitne hisse rang hain? Choose karein
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-muted">
            Ek example chunein — circle, bar aur number line ek saath badal
            jayenge. Phir circle ke kisi hisse par click kar ke khud bhi try
            karein.
          </p>

          <div
            role="group"
            aria-label="Fraction examples"
            className="mt-3.5 flex flex-wrap gap-2"
          >
            {FRACTION_EXAMPLES.map((item) => {
              const active =
                item.numerator === numerator &&
                item.denominator === denominator;

              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => selectExample(item.id)}
                  className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-all duration-150 ease-clay focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pk-600 ${
                    active
                      ? "border-pk-900 bg-pk-900 text-white shadow-clay dark:border-pk-400"
                      : "border-hairline hover:border-pk-400 hover:bg-pk-50 dark:hover:bg-pk-950"
                  }`}
                >
                  <span className="font-mono text-base font-semibold">
                    {item.label}
                  </span>
                  <span className={active ? "text-pk-100" : "text-muted"}>
                    {item.spoken}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="card card-pad">
          <div className="grid gap-6 sm:grid-cols-[auto_1fr] sm:items-center">
            <FractionDiagram
              shaded={shaded}
              denominator={denominator}
              onToggleSector={toggleSector}
            />
            <div className="space-y-4">
              <FractionBar shaded={shaded} denominator={denominator} />
              <FractionNumberLine
                numerator={numerator}
                denominator={denominator}
              />
            </div>
          </div>

          <p className="mt-5 text-base font-semibold tabular-nums">
            {numerator}/{denominator}
          </p>
          <p className="mt-2.5 text-sm leading-relaxed text-foreground/90">
            {matched ? matched.english : SELF_MADE.english}
          </p>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            {matched ? matched.urdu : SELF_MADE.urdu}
          </p>
        </section>

        <section className="card card-pad">
          <h3 className="eyebrow">Do numbers ka matlab</h3>
          <p className="mt-2.5 text-sm leading-relaxed text-foreground/90">
            {NUMERATOR_DENOMINATOR.english}
          </p>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            {NUMERATOR_DENOMINATOR.urdu}
          </p>

          <p className="mt-4 rounded-control bg-pk-50 px-3.5 py-3 text-sm leading-relaxed text-pk-900 dark:bg-pk-950 dark:text-pk-100">
            {ROTI_EXAMPLE.english}
          </p>
          <p className="mt-2 px-1 text-sm leading-relaxed text-muted">
            {ROTI_EXAMPLE.urdu}
          </p>
        </section>

        {/*
          The three questions are a general fractions quiz — they do not change
          with the example. Saying so here stops the preset from looking like
          it sets the questions.
        */}
        <p className="text-sm leading-relaxed text-muted">
          Teen sawaal fractions ke hain, aur yeh har example ke liye same rehte
          hain. Chuna hua example sirf diagram badalta hai.
        </p>

        <button
          type="button"
          onClick={startQuiz}
          className="btn btn-lg btn-primary w-full"
        >
          3 sawaal hal karein
          <ArrowRightIcon className="h-5 w-5" />
        </button>
      </div>
    );
  }

  if (phase === "quiz") {
    const question = questions[index];
    // Defensive: an empty round would leave `question` undefined.
    if (!question) return null;

    const chosen = picks[index];
    const answered = chosen !== undefined;
    const isLast = index === questions.length - 1;
    const progress = ((index + (answered ? 1 : 0)) / questions.length) * 100;

    return (
      <div className="space-y-4">
        {/*
          The live region reads the score when it becomes ready. The question is
          what the focus lands on — the two announcements carry different text.
        */}
        <div
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className="sr-only"
        >
          {announcement}
        </div>
        <div>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <p className="font-medium tabular-nums">
              Sawaal {index + 1} / {questions.length}
            </p>
            <p className="text-muted">Mathematics · Fractions</p>
          </div>
          <div aria-hidden="true" className="track mt-2">
            <div
              className="track-fill"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        <div className="card card-pad">
          <p className="eyebrow">Fractions</p>

          {/* Short reminder that this is a general fractions quiz, not one
              that depends on the chosen example. */}
          <p className="mt-1 text-sm text-muted">
            Har example ke liye yehi teen sawaal hain.
          </p>

          <fieldset ref={quizFieldsetRef} tabIndex={-1} className="mt-2">
            <legend className="text-lg font-semibold">
              {question.question}
            </legend>
            <div className="mt-3.5 grid gap-2">
              {question.options.map((option, optionIndex) => (
                <McqOption
                  key={optionIndex}
                  name={`fractions-${question.id}`}
                  optionIndex={optionIndex}
                  option={option}
                  chosen={chosen}
                  correctIndex={question.correctIndex}
                  onSelect={() =>
                    setPicks((prev) =>
                      prev[index] === undefined
                        ? { ...prev, [index]: optionIndex }
                        : prev,
                    )
                  }
                />
              ))}
            </div>
          </fieldset>

          <div aria-live="polite">
            {answered && (
              <p className="mt-3.5 flex gap-2.5 rounded-control bg-pk-50 px-3.5 py-2.5 text-sm leading-relaxed text-pk-900 dark:bg-pk-950 dark:text-pk-100">
                <span className="mt-0.5 shrink-0">
                  {chosen === question.correctIndex ? (
                    <CheckIcon className="h-4 w-4" />
                  ) : (
                    <CrossIcon className="h-4 w-4" />
                  )}
                </span>
                <span>
                  <strong className="font-semibold">
                    {chosen === question.correctIndex
                      ? "Sahi jawab! "
                      : `Sahi jawab ${OPTION_LETTERS[question.correctIndex]} tha. `}
                  </strong>
                  {question.explanation}
                </span>
              </p>
            )}
          </div>

          <button
            type="button"
            disabled={!answered}
            onClick={() => (isLast ? finish() : setIndex(index + 1))}
            className="btn btn-lg btn-primary mt-4"
          >
            {isLast ? "Result dekhein" : "Agla sawaal"}
            <ArrowRightIcon className="h-5 w-5" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-rise space-y-4">
      {/*
        The live region is already registered from the earlier phases, so
        changing its text to the score is what the screen reader announces.
      */}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {announcement}
      </div>
      <section
        aria-labelledby="result-heading"
        className="card-accent card-pad text-center"
      >
        <h2
          id="result-heading"
          ref={resultHeadingRef}
          tabIndex={-1}
          className="eyebrow justify-center"
        >
          Result — Fractions
        </h2>

        <div
          aria-hidden="true"
          className="mx-auto mt-4 grid h-32 w-32 place-items-center rounded-full"
          style={{
            background: `conic-gradient(var(--score-fill) ${percent}%, var(--score-track) 0)`,
          }}
        >
          <div className="grid h-26 w-26 place-items-center rounded-full bg-surface">
            <p className="text-3xl font-bold tracking-tight tabular-nums">
              {percent}%
            </p>
          </div>
        </div>

        <p className="mt-3.5 text-lg font-semibold tabular-nums">
          {correctCount} / {questions.length} sahi
        </p>
        <p className="mt-1 text-muted">{gradeLabel(percent)}</p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={startQuiz}
            className="btn btn-primary"
          >
            <RetryIcon className="h-5 w-5" />
            Dobara koshish karein
          </button>
          <button
            type="button"
            onClick={() => setPhase("explore")}
            className="btn btn-secondary"
          >
            Diagram par wapas
          </button>
          <Link href="/assessment" className="btn btn-secondary">
            <BookIcon className="h-5 w-5" />
            Report dekhein
          </Link>
        </div>
      </section>

      <section aria-labelledby="review-heading" className="card card-pad">
        <h2 id="review-heading" className="text-lg font-semibold">
          Review
        </h2>
        <ol className="mt-3 space-y-3">
          {questions.map((question, position) => {
            const pick = picks[position];
            const ok = pick === question.correctIndex;

            return (
              <li
                key={question.id}
                className="flex items-start gap-2.5 rounded-control border border-hairline p-3.5"
              >
                <span
                  className={`mt-0.5 shrink-0 ${ok ? "text-pk-700 dark:text-pk-300" : "text-red-600 dark:text-red-400"}`}
                >
                  {ok ? (
                    <CheckIcon className="h-5 w-5" />
                  ) : (
                    <CrossIcon className="h-5 w-5" />
                  )}
                  <span className="sr-only">{ok ? "Sahi" : "Ghalat"}</span>
                </span>
                <div className="min-w-0">
                  <p className="font-medium">
                    {position + 1}. {question.question}
                  </p>
                  <p className="mt-1 text-sm text-muted">
                    Sahi jawab: {OPTION_LETTERS[question.correctIndex]} —{" "}
                    {question.options[question.correctIndex]}
                    {!ok && pick !== undefined && (
                      <> · Aap ne {OPTION_LETTERS[pick]} chuna</>
                    )}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      {firstWrong && (
        <section className="card card-pad">
          <p className="eyebrow">
            <BoltIcon className="h-4 w-4" />
            Yahan kami rah gayi
          </p>
          <h2 className="mt-1.5 text-lg font-semibold">Fractions</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted">
            AI Tutor se yeh topic dobara samjhein, phir quiz repeat karein.
          </p>
          <Link
            href="/tutor?subject=Mathematics&topic=Fractions"
            className="btn btn-outline mt-3.5"
          >
            Tutor se samjhein
            <ArrowRightIcon className="h-4 w-4" />
          </Link>
        </section>
      )}
    </div>
  );
}