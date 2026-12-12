import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { readList, TOUR_SEEN_KEY, writeList } from "@lib/mockStore";
import type { User } from "@lib/supabase.types";
import { tourSteps } from "./steps";
import type { Box, Size, TourPage, TourStep, TourStore } from "./types";

const hasSeenTour = (userId: string) => readList<string>(TOUR_SEEN_KEY).includes(userId);

function markTourSeen(userId: string) {
  const seen = readList<string>(TOUR_SEEN_KEY);
  if (!seen.includes(userId)) writeList(TOUR_SEEN_KEY, [...seen, userId]);
}

/**
 * The dashboard walkthrough: a welcome card, then one card per dashboard widget, sidebar tab
 * and top-bar item. It opens by itself the first time someone reaches the dashboard, and
 * again from the Quick tour button. Closing it (or finishing) counts as seen.
 */
export function useTour(user: User, pages: TourPage[], canPostAnnouncements: boolean): TourStore {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [seen, setSeen] = useState(() => hasSeenTour(user.id));
  const [started, setStarted] = useState(false);
  const [index, setIndex] = useState(0);

  const steps = tourSteps({ role: user.role, canPostAnnouncements, pages });
  const open = started || (!seen && pathname === "/");

  /** Starts from the welcome card, on the dashboard (where the widgets are) */
  function start() {
    setIndex(0);
    setStarted(true);
    if (pathname !== "/") navigate("/");
  }

  function end() {
    setStarted(false);
    setIndex(0);
    setSeen(true);
    markTourSeen(user.id);
  }

  function next() {
    if (index >= steps.length) end();
    else setIndex(index + 1);
  }

  /** Back stops at the first step; the welcome card isn't shown again */
  function back() {
    setIndex(Math.max(1, index - 1));
  }

  return {
    open,
    index,
    steps,
    step: index > 0 ? (steps[index - 1] ?? null) : null,
    firstName: user.profile?.preferredName || user.profile?.name?.split(" ")[0] || "",
    role: user.role,
    start,
    next,
    back,
    end,
  };
}

/** Where the step's element and its card are on screen, measured every frame */
interface Frame {
  target: string;
  /** Null when the element isn't on the page or is hidden */
  box: Box | null;
  card: Size;
  view: Size;
}

const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Follows the element a step points at (`[data-tour="…"]`) while the step is shown:
 * scrolls it into view once, then reports its position every frame, so the lit-up area
 * stays on it through scrolling, resizing, the phone menu sliding in and data loading.
 * `cardRef` is the step's card, measured so it can be placed where it fits.
 */
export function useStepFrame(step: TourStep | null, cardRef: React.RefObject<HTMLElement | null>): Frame | null {
  const [frame, setFrame] = useState<Frame | null>(null);
  const target = step?.target ?? null;
  const placement = step?.placement;

  useEffect(() => {
    if (!target) return;
    let raf = 0;
    let scrolled = false;
    let last = "";

    const tick = () => {
      const el = document.querySelector(`[data-tour="${target}"]`);
      const card = cardRef.current;

      if (el && !scrolled) {
        scrolled = true;
        // Centred only when that leaves room for the card above or below; taller widgets start under the top bar
        const cardRoom = (card?.offsetHeight ?? 220) + 40;
        const centred = el.getBoundingClientRect().height <= window.innerHeight - cardRoom * 2;
        el.scrollIntoView({
          // Sidebar tabs are usually on screen already
          block: placement === "side" ? "nearest" : centred ? "center" : "start",
          behavior: prefersReducedMotion() ? "auto" : "smooth",
        });
      }

      const r = el?.getBoundingClientRect();
      const box = r && r.width > 0 && r.height > 0 ? { top: r.top, left: r.left, width: r.width, height: r.height } : null;
      const next: Frame = {
        target,
        box,
        card: { width: card?.offsetWidth ?? 352, height: card?.offsetHeight ?? 220 },
        view: { width: window.innerWidth, height: window.innerHeight },
      };
      const key = JSON.stringify(next);
      if (key !== last) {
        last = key;
        setFrame(next);
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, placement, cardRef]);

  // A frame left over from the previous step doesn't count
  return frame && frame.target === target ? frame : null;
}
