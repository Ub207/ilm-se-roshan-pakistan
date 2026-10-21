"use client";

/**
 * The visual models of a fraction — a pie, a bar, and a number line.
 *
 * All three read from the same `{ denominator, shaded }`, so they can never
 * disagree with each other, and each carries a text alternative: the diagram
 * is a way of understanding the idea, never the only way of reading it.
 *
 * The pie's sectors are real buttons, so a student can shade and unshade them
 * and watch the fraction change — that is where "2/4 is the same as 1/2"
 * comes from. The bar and the number line are static pictures of the same
 * state.
 *
 * The only colour used is the flag green already in the palette, and the only
 * motion is a 150ms colour change, so dark mode and `prefers-reduced-motion`
 * need nothing special here.
 */

type Shade = {
  /** Indices of the shaded parts, in any order. */
  shaded: readonly number[];
  denominator: number;
};

const PIE = 220;

/** Point on a circle, `angleDeg` measured clockwise from the top. */
function polar(
  cx: number,
  cy: number,
  radius: number,
  angleDeg: number,
): [number, number] {
  const radians = (angleDeg - 90) * (Math.PI / 180);
  return [cx + radius * Math.cos(radians), cy + radius * Math.sin(radians)];
}

/** The SVG path for one sector, from `startAngle` to `endAngle` in degrees. */
function sectorPath(
  cx: number,
  cy: number,
  radius: number,
  startAngle: number,
  endAngle: number,
): string {
  const [x1, y1] = polar(cx, cy, radius, startAngle);
  const [x2, y2] = polar(cx, cy, radius, endAngle);
  const largeArc = endAngle - startAngle > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2} Z`;
}

/**
 * The pie, drawn as SVG sectors.
 *
 * Sectors are keyboard-reachable buttons when `onToggleSector` is given, and
 * a plain image otherwise — so the same component serves the interactive
 * lesson and any static use of the diagram.
 */
export function FractionDiagram({
  shaded,
  denominator,
  onToggleSector,
}: Shade & {
  /** Called with the index of the sector the student clicked. */
  onToggleSector?: (index: number) => void;
}) {
  const safeDenominator = Math.max(1, Math.round(denominator));
  const cx = PIE / 2;
  const cy = PIE / 2;
  const radius = PIE / 2 - 1;
  const step = 360 / safeDenominator;
  const interactive = typeof onToggleSector === "function";

  const sectors = Array.from({ length: safeDenominator }, (_, index) => ({
    index,
    start: index * step,
    end: (index + 1) * step,
    shaded: shaded.includes(index),
  }));

  return (
    <svg
      viewBox={`0 0 ${PIE} ${PIE}`}
      role={interactive ? "group" : "img"}
      aria-label={
        interactive
          ? "Fraction circle. Choose a part to shade or unshade it."
          : `A circle cut into ${safeDenominator} equal parts, ${shaded.length} of them shaded.`
      }
      className="mx-auto block h-auto w-full max-w-[17rem]"
    >
      {sectors.map((sector) => {
        const path = sectorPath(
          cx,
          cy,
          radius,
          sector.start,
          sector.end,
        );

        if (!interactive) {
          return (
            <path
              key={sector.index}
              d={path}
              fill={sector.shaded ? "var(--color-pk-700)" : "var(--surface)"}
              stroke="var(--hairline)"
              strokeWidth="1.5"
            />
          );
        }

        return (
          <path
            key={sector.index}
            d={path}
            role="button"
            tabIndex={0}
            aria-pressed={sector.shaded}
            aria-label={`Hissa ${sector.index + 1} of ${safeDenominator}${
              sector.shaded ? " — rang hai" : " — rang nahi hai"
            }`}
            onClick={() => onToggleSector(sector.index)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onToggleSector(sector.index);
              }
            }}
            fill={sector.shaded ? "var(--color-pk-700)" : "var(--surface)"}
            stroke="var(--hairline)"
            strokeWidth="1.5"
            className="cursor-pointer transition-colors duration-150 ease-clay focus:outline-none focus-visible:stroke-pk-900 dark:focus-visible:stroke-pk-200"
          />
        );
      })}

      {/* A hairline around the whole circle, so the outer edge stays crisp even
          when every sector is shaded and the internal strokes vanish. */}
      <circle
        cx={cx}
        cy={cy}
        r={radius}
        fill="none"
        stroke="var(--hairline)"
        strokeWidth="1.5"
        pointerEvents="none"
      />
    </svg>
  );
}

/**
 * The bar model: the same fraction laid out as a strip. Grade 5 students meet
 * this as "fractions of a set" — 8 cake pieces, 2 eaten — so it is the bridge
 * between the circle and the word problems.
 */
export function FractionBar({ shaded, denominator }: Shade) {
  const safeDenominator = Math.max(1, Math.round(denominator));
  const left = 4;
  const width = 192;
  const top = 6;
  const height = 26;
  const partWidth = width / safeDenominator;

  return (
    <svg
      viewBox="0 0 200 40"
      role="img"
      aria-label={`A bar cut into ${safeDenominator} equal parts, ${shaded.length} of them shaded.`}
      className="block h-auto w-full"
    >
      {Array.from({ length: safeDenominator }, (_, index) => (
        <rect
          key={index}
          x={left + index * partWidth}
          y={top}
          width={partWidth}
          height={height}
          fill={shaded.includes(index) ? "var(--color-pk-700)" : "var(--surface)"}
          stroke="var(--hairline)"
          strokeWidth="1.5"
        />
      ))}
    </svg>
  );
}

/**
 * The number line. Shows *where* the fraction sits between 0 and 1, which is
 * the idea a shaded circle cannot carry on its own.
 */
export function FractionNumberLine({
  numerator,
  denominator,
}: {
  numerator: number;
  denominator: number;
}) {
  const safeDenominator = Math.max(1, Math.round(denominator));
  const safeNumerator = Math.max(
    0,
    Math.min(safeDenominator, Math.round(numerator)),
  );

  const left = 14;
  const span = 172;
  const y = 22;
  const markerX = left + (safeNumerator / safeDenominator) * span;

  const ticks = Array.from({ length: safeDenominator + 1 }, (_, k) => {
    const fraction = k / safeDenominator;
    return {
      fraction,
      x: left + fraction * span,
      label:
        k === 0 ? "0" : k === safeDenominator ? "1" : `${k}/${safeDenominator}`,
    };
  });

  return (
    <svg
      viewBox="0 0 200 44"
      role="img"
      aria-label={`Number line from 0 to 1, divided into ${safeDenominator} equal parts, with a marker on ${safeNumerator}/${safeDenominator}.`}
      className="block h-auto w-full"
    >
      <line
        x1={left}
        y1={y}
        x2={left + span}
        y2={y}
        stroke="var(--hairline)"
        strokeWidth="1.5"
      />

      {ticks.map((tick) => (
        <g key={tick.fraction}>
          <line
            x1={tick.x}
            y1={y - 5}
            x2={tick.x}
            y2={y + 5}
            stroke="var(--hairline)"
            strokeWidth="1.5"
          />
          <text
            x={tick.x}
            y={y + 18}
            textAnchor="middle"
            className="fill-muted"
            style={{ fontSize: "10px" }}
          >
            {tick.label}
          </text>
        </g>
      ))}

      <circle
        cx={markerX}
        cy={y}
        r="5"
        fill="var(--color-pk-700)"
        stroke="var(--surface)"
        strokeWidth="2"
      />
    </svg>
  );
}
