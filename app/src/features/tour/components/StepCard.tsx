import type { TourStep } from "../types";
import { cn } from "@lib/cn";
import { progressLabel, tourButtonClass, tourCardClass, tourOutlineButtonClass } from "../utils";
import TourCloseButton from "./TourCloseButton";

interface StepCardProps {
  step: TourStep;
  /** 1-based */
  current: number;
  total: number;
  /** Where the card sits (fixed, in viewport pixels); hidden until it's been measured */
  style: React.CSSProperties;
  cardRef: React.Ref<HTMLDivElement>;
  onBack: () => void;
  onNext: () => void;
  onClose: () => void;
}

/** One stop of the tour (blue, white text): what the lit-up widget, tab or top-bar item is, a progress bar ("3 of 14"), Back / Next and an x */
export default function StepCard({ step, current, total, style, cardRef, onBack, onNext, onClose }: StepCardProps) {
  const label = progressLabel(current, total);
  const last = current === total;

  return (
    <div
      ref={cardRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="tour-step-title"
      aria-describedby="tour-step-text"
      style={style}
      className={cn("fixed w-[min(22rem,calc(100vw-2rem))] animate-[tour-in_0.2s_ease-out] p-5", tourCardClass)}>
      <div className="flex items-start justify-between gap-3">
        <h2 id="tour-step-title" className="text-base leading-snug font-bold">
          {step.title}
        </h2>
        <TourCloseButton onClick={onClose} />
      </div>
      <p id="tour-step-text" className="mt-1.5 text-sm leading-relaxed">
        {step.description}
      </p>

      <div className="mt-4 flex items-center gap-3">
        <div
          role="progressbar"
          aria-label="Tour progress"
          aria-valuemin={1}
          aria-valuemax={total}
          aria-valuenow={current}
          aria-valuetext={label}
          className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/30">
          <div className="h-full rounded-full bg-white" style={{ width: `${(current / total) * 100}%` }} />
        </div>
        <span className="shrink-0 text-xs font-semibold tabular-nums">{label}</span>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2">
        {current > 1 ? (
          <button type="button" onClick={onBack} className={tourOutlineButtonClass}>
            Back
          </button>
        ) : (
          <span />
        )}
        {/* Focus follows the tour, so Enter moves on */}
        <button type="button" autoFocus onClick={onNext} className={tourButtonClass}>
          {last ? "Finish" : "Next"}
        </button>
      </div>
    </div>
  );
}
