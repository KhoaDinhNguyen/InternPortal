import BrandMark from "@components/BrandMark";
import type { UserRole } from "../../login/types";
import { welcomeText } from "../steps";
import { cn } from "@lib/cn";
import { tourButtonClass, tourCardClass } from "../utils";
import TourCloseButton from "./TourCloseButton";

interface WelcomeCardProps {
  firstName: string;
  role: UserRole | null;
  onStart: () => void;
  onClose: () => void;
}

/** The tour's first card (blue, white text), in the middle of the dimmed screen: a thank-you and "Let's go" */
export default function WelcomeCard({ firstName, role, onStart, onClose }: WelcomeCardProps) {
  return (
    <div className="absolute inset-0 flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-welcome-title"
        aria-describedby="tour-welcome-text"
        className={cn("w-full max-w-md animate-[tour-in_0.2s_ease-out] p-6", tourCardClass)}>
        <div className="flex items-start justify-between gap-3">
          <BrandMark inverse />
          <TourCloseButton onClick={onClose} />
        </div>

        <h2 id="tour-welcome-title" className="mt-4 text-xl leading-snug font-bold">
          Thanks for joining Lalaforever Inc.{firstName && `, ${firstName}`}!
        </h2>
        <p id="tour-welcome-text" className="mt-2 text-sm leading-relaxed">
          {welcomeText(role)}
        </p>

        <div className="mt-6 flex justify-end">
          {/* Focus moves into the tour so Enter starts it */}
          <button type="button" autoFocus onClick={onStart} className={tourButtonClass}>
            Let's go
          </button>
        </div>
      </div>
    </div>
  );
}
