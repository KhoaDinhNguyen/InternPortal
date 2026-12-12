import { cn } from "@lib/cn";
import { colors } from "@styles/colors";

/** The "L" of Lalaforever and its spark, on a 64-unit grid (the same shapes as public/favicon.svg) */
const LETTER = "M19 13H28V42H45V51H19Z";
const SPARK =
  "M46 9C47.44 16.56 47.44 16.56 55 18C47.44 19.44 47.44 19.44 46 27C44.56 19.44 44.56 19.44 37 18C44.56 16.56 44.56 16.56 46 9Z";

/**
 * The logo tile (an "L" with a pink spark, matching the favicon): `lg` on the sign-in page,
 * `sm` in the sidebar and top bar. `inverse` (white tile, blue mark) sits on a blue background.
 */
export default function BrandMark({ size = "sm", inverse = false }: { size?: "sm" | "lg"; inverse?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-hidden",
        inverse ? "bg-white text-primary" : "bg-primary text-white",
        size === "lg" ? "size-13 rounded-2xl" : "size-8 rounded-lg",
      )}>
      <svg viewBox="0 0 64 64" className="size-full">
        <path d={LETTER} fill="currentColor" />
        <path d={SPARK} fill={inverse ? colors.TERTIARY : colors.TERTIARY_LIGHT} />
      </svg>
    </div>
  );
}
