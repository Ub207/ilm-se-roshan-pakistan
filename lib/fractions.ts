/**
 * Grade 5 Fractions — the content behind the visual lesson.
 *
 * Local and deterministic for the same reason the quiz bank is (see
 * `lib/quiz.ts`): the diagram has to work with no network and no model, and a
 * fraction is not a topic where a free model should be trusted to define a
 * term. Nothing here is generated at runtime.
 *
 * Importable from Server and Client Components — values only, no `process.env`
 * and no server-only imports.
 */

export type FractionExample = {
  id: string;
  /** The fraction as the student reads it, e.g. "3/4". */
  label: string;
  numerator: number;
  denominator: number;
  /** How a teacher would say it out loud in class. */
  spoken: string;
  /** Plain English: what the diagram shows and what the fraction means. */
  english: string;
  /** The same idea in Roman Urdu, in the register the rest of the app uses. */
  urdu: string;
};

/**
 * The three examples the lesson walks through, in the order a teacher would
 * teach them: half first, then a quarter, then three quarters.
 */
export const FRACTION_EXAMPLES: readonly FractionExample[] = [
  {
    id: "half",
    label: "1/2",
    numerator: 1,
    denominator: 2,
    spoken: "one half",
    english:
      "The circle is cut into 2 equal parts and 1 part is shaded. That is one half. The 2 says how many equal parts the whole was cut into, and the 1 says how many of them you have.",
    urdu:
      "Circle ko 2 barabar hisson mein baanta gaya hai aur 1 hissa rang hai. Yeh aadha hai. 2 batata hai ke poori cheez 2 barabar hisson mein tooti thi, aur 1 batata hai ke aap ke paas un mein se 1 hissa hai.",
  },
  {
    id: "quarter",
    label: "1/4",
    numerator: 1,
    denominator: 4,
    spoken: "one quarter",
    english:
      "The circle is cut into 4 equal parts and 1 part is shaded. That is one quarter — one part out of four. Compare it with 1/2: it is the same circle, cut into more pieces, so each piece is smaller.",
    urdu:
      "Circle ko 4 barabar hisson mein baanta gaya hai aur 1 hissa rang hai. Yeh chaar mein se ek hissa hai. Isay 1/2 se milayein — wohi circle, magar zyada tukdon mein, is liye har tukda chhota ho jata hai.",
  },
  {
    id: "three-quarters",
    label: "3/4",
    numerator: 3,
    denominator: 4,
    spoken: "three quarters",
    english:
      "The circle is cut into 4 equal parts and 3 parts are shaded. That is three quarters. Only 1 part is left, and 1/4 + 3/4 = 1 whole — the shaded part and the empty part make the whole again.",
    urdu:
      "Circle ko 4 barabar hisson mein baanta gaya hai aur 3 hisse rang hain. Yeh chaar mein se teen hisse hain. Sirf 1 hissa bacha hai, aur 1/4 + 3/4 = 1 poora — yaani rang hissa aur khali hissa mila kar poora ban jata hai.",
  },
];

/**
 * What the two numbers in a fraction are for. Shown under every example,
 * because a Grade 5 student who can name the numerator and the denominator
 * can read any fraction they meet later.
 */
export const NUMERATOR_DENOMINATOR = {
  english:
    "The top number is the numerator — how many parts you have. The bottom number is the denominator — how many equal parts the whole was cut into.",
  urdu:
    "Upar ka number numerator hai — aap ke paas kitne hisse hain. Neeche ka number denominator hai — poori cheez kitne barabar hisson mein tooti thi.",
} as const;

/** A concrete example from the student's own life, in the app's usual register. */
export const ROTI_EXAMPLE = {
  english:
    "Try it with a roti. Cut it into 4 equal pieces and eat 3 — you have eaten 3/4 of the roti.",
  urdu:
    "Roti ke saath samjhein. Ise 4 barabar hisson mein kaatein aur 3 kha lein — aap ne roti ka 3/4 kha liya.",
} as const;

/** Shown when the student has shaded slices themselves rather than picked a preset. */
export const SELF_MADE = {
  english:
    "You built this fraction yourself. The shaded parts are on top, the total number of equal parts is below — that is how every fraction is read.",
  urdu:
    "Yeh fraction aap ne apne aap banaya hai. Rang hisse upar hain, barabar hisson ki kul tadaad neeche — har fraction isi tarah parhta hai.",
} as const;
