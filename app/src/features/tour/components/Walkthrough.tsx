import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useStepFrame } from "../hooks";
import type { TourStore } from "../types";
import { padBox, placeCard, SPOTLIGHT_PAD } from "../utils";
import StepCard from "./StepCard";
import WelcomeCard from "./WelcomeCard";

/** What covers everything except the widget or tab being shown, and the ring around it (index.css; navy in the dark theme) */
const DIM = "var(--color-tour-dim)";
const RING = "var(--color-tour-ring)";

/**
 * The walkthrough on top of the whole app (render it only while `tour.open`):
 * - The welcome card in the middle of a dimmed screen
 * - Then each step: its widget, sidebar tab or top-bar item stays lit (a hole in the dim), with the card beside it
 * The app underneath can't be clicked or tabbed to; Escape or any card's x ends the tour.
 */
export default function Walkthrough({ tour }: { tour: TourStore }) {
  const cardRef = useRef<HTMLDivElement>(null);
  const frame = useStepFrame(tour.step, cardRef);
  const { end } = tour;
  // What had focus (the Quick tour button), read before the card's button takes it
  const [returnFocusTo] = useState(() => (document.activeElement instanceof HTMLElement ? document.activeElement : null));

  // The app behind the tour is out of reach (clicks, Tab, screen readers); focus goes back where it was afterwards
  useEffect(() => {
    const root = document.getElementById("root");
    root?.setAttribute("inert", "");
    return () => {
      root?.removeAttribute("inert");
      // A frame later, and only if the tour really closed (React's dev double-mount puts `inert` straight back)
      requestAnimationFrame(() => {
        if (!root?.hasAttribute("inert")) returnFocusTo?.focus();
      });
    };
  }, [returnFocusTo]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && end();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [end]);

  const spot = tour.step && frame?.box ? padBox(frame.box, SPOTLIGHT_PAD) : null;

  // Beside the lit-up area; in the middle when the element isn't on screen; hidden until measured
  let cardStyle: React.CSSProperties = { visibility: "hidden", top: 0, left: 0 };
  if (frame && spot && tour.step) cardStyle = placeCard(spot, frame.card, frame.view, tour.step.placement);
  else if (frame) cardStyle = { top: "50%", left: "50%", transform: "translate(-50%, -50%)" };

  return createPortal(
    <div className="fixed inset-0 z-200">
      {spot ? (
        // A light ring around the hole, and the dim everywhere else (the huge shadow)
        <div
          aria-hidden="true"
          className="pointer-events-none absolute rounded-lg"
          style={{
            top: spot.top,
            left: spot.left,
            width: spot.width,
            height: spot.height,
            boxShadow: `0 0 0 2px ${RING}, 0 0 0 200vmax ${DIM}`,
          }}
        />
      ) : (
        <div aria-hidden="true" className="absolute inset-0" style={{ background: DIM }} />
      )}

      {tour.step ? (
        <StepCard
          key={tour.index}
          step={tour.step}
          current={tour.index}
          total={tour.steps.length}
          style={cardStyle}
          cardRef={cardRef}
          onBack={tour.back}
          onNext={tour.next}
          onClose={end}
        />
      ) : (
        <WelcomeCard firstName={tour.firstName} role={tour.role} onStart={tour.next} onClose={end} />
      )}
    </div>,
    document.body,
  );
}
