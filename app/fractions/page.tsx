import type { Metadata } from "next";

import { BoltIcon } from "@/components/icons";
import { FRACTION_EXAMPLES } from "@/lib/fractions";

import FractionsClient from "./fractions-client";

export const metadata: Metadata = {
  title: "Fractions — Visual Lesson",
  description:
    "Grade 5 fractions with a pie, a bar, and a number line. Choose 1/2, 1/4 or 3/4, then answer three practice questions.",
};

/**
 * The Grade 5 visual lesson.
 *
 * A Server Component, like every other page here: the shell, the heading, and
 * the metadata are static, and the interactive part lives in the client
 * sibling. Nothing on this page talks to the network — the diagram and the
 * three questions are local, so the lesson works even when the OpenRouter free
 * tier is rate limited.
 */
export default function FractionsPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="mb-6 sm:mb-8">
        <p className="eyebrow">
          <BoltIcon className="h-4 w-4" />
          Visual lesson · Grade 5
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
          Fractions ko dekhein
        </h1>
        <p className="mt-2.5 max-w-2xl leading-relaxed text-muted">
          Circle, bar aur number line par fraction ko dekhein — {FRACTION_EXAMPLES.map(
            (example) => example.label,
          ).join(", ")} — phir teen sawaal hal karein.
        </p>
      </div>

      <FractionsClient />
    </main>
  );
}
