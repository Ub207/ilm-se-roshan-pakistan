/**
 * Site-wide chrome constants, shared by the header, the footer, and metadata.
 *
 * Safe to import from Server or Client Components: values only, no secrets.
 */

export const SITE_NAME = "Ilm Se Roshan Pakistan";

/** One-line positioning statement. Also the hero headline on the home page. */
export const SITE_TAGLINE =
  "AI-Powered Learning for Every Student in Pakistan";

export const SITE_TAGLINE_UR = "Har bacha, har topic, har waqt.";

export const GITHUB_URL = "https://github.com/Ub207/ilm-se-roshan-pakistan";

/** Primary navigation, in the order a new student should meet the app. */
export const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/tutor", label: "AI Tutor" },
  { href: "/quiz", label: "Quiz" },
  { href: "/assessment", label: "Report" },
] as const;

/**
 * The Grade 5 visual lesson.
 *
 * Kept out of `NAV_LINKS` deliberately: the header lays its links out as a
 * four-column grid on phones, and a fifth item would squeeze every target.
 * This one is linked from the home page, the footer, the tutor, and the
 * report instead.
 */
export const VISUAL_LESSON = {
  href: "/fractions",
  /** Short label for a link. */
  label: "Fractions (visual)",
  /** Heading and description for the featured card on the home page. */
  title: "Fractions — visual lesson",
  body: "Grade 5 fractions ko circle, bar aur number line par dekhein. 1/2, 1/4, 3/4 choose karein, hisse rang karein, phir teen sawaal hal karein.",
} as const;
