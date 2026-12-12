import type { Box, Size, TourStep } from "./types";

/** The blue tour card itself (welcome and steps): `tour` tokens in index.css, so it reads well on light and dark */
export const tourCardClass = "rounded-card bg-tour text-white shadow-2xl dark:ring-1 dark:ring-white/15";

/** Main button on the blue tour cards (Let's go, Next, Finish): white with text in the cards' blue, square corners */
export const tourButtonClass =
  "bg-white px-5 py-2 text-sm font-semibold text-tour transition-colors hover:bg-tour-light focus-visible:outline-white";

/** Back on a step card: white outline on the blue */
export const tourOutlineButtonClass =
  "border border-white/80 px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-white/15 focus-visible:outline-white";

/** Space between the highlighted element and the edge of its lit-up area */
export const SPOTLIGHT_PAD = 6;
/** Space between the lit-up area and the card */
const GAP = 12;
/** The card never comes closer than this to the window's edge */
const MARGIN = 16;

/** Grows a box by `pad` on every side */
export function padBox(box: Box, pad: number): Box {
  return { top: box.top - pad, left: box.left - pad, width: box.width + pad * 2, height: box.height + pad * 2 };
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, Math.max(min, max)));

type Side = "below" | "above" | "right" | "left";

/** Where the card goes on each side, or null when it doesn't fit there */
function placeOn(side: Side, target: Box, card: Size, view: Size): { top: number; left: number } | null {
  const alongX = clamp(target.left, MARGIN, view.width - card.width - MARGIN);
  const alongY = clamp(target.top, MARGIN, view.height - card.height - MARGIN);

  switch (side) {
    case "below": {
      const top = target.top + target.height + GAP;
      return top + card.height <= view.height - MARGIN ? { top, left: alongX } : null;
    }
    case "above": {
      const top = target.top - GAP - card.height;
      return top >= MARGIN ? { top, left: alongX } : null;
    }
    case "right": {
      const left = target.left + target.width + GAP;
      return left + card.width <= view.width - MARGIN ? { top: alongY, left } : null;
    }
    case "left": {
      const left = target.left - GAP - card.width;
      return left >= MARGIN ? { top: alongY, left } : null;
    }
  }
}

/** How much of the card fits on each side (1 = all of it, with the gap and margin) */
function roomOn(side: Side, target: Box, card: Size, view: Size): number {
  const across = card.width + GAP + MARGIN;
  const upDown = card.height + GAP + MARGIN;
  switch (side) {
    case "below":
      return (view.height - target.top - target.height) / upDown;
    case "above":
      return target.top / upDown;
    case "right":
      return (view.width - target.left - target.width) / across;
    case "left":
      return target.left / across;
  }
}

/**
 * Top-left corner for a step's card next to its lit-up area (`target`, already padded).
 * Sidebar tabs try the right first; dashboard cards try below, then above, then the sides.
 * When nothing fits (a widget that fills the window), the card goes on the side with the
 * most room, pushed inside the window, so it covers as little of the widget as it can.
 */
export function placeCard(target: Box, card: Size, view: Size, placement: TourStep["placement"]): { top: number; left: number } {
  const order: Side[] = placement === "side" ? ["right", "below", "above", "left"] : ["below", "above", "left", "right"];
  for (const side of order) {
    const spot = placeOn(side, target, card, view);
    if (spot) return spot;
  }

  const best = order.reduce((a, b) => (roomOn(b, target, card, view) > roomOn(a, target, card, view) ? b : a));
  const maxTop = view.height - card.height - MARGIN;
  const maxLeft = view.width - card.width - MARGIN;
  const alongX = clamp(target.left, MARGIN, maxLeft);
  const alongY = clamp(target.top, MARGIN, maxTop);
  switch (best) {
    case "below":
      return { top: clamp(target.top + target.height + GAP, MARGIN, maxTop), left: alongX };
    case "above":
      return { top: clamp(target.top - GAP - card.height, MARGIN, maxTop), left: alongX };
    case "right":
      return { top: alongY, left: clamp(target.left + target.width + GAP, MARGIN, maxLeft) };
    case "left":
      return { top: alongY, left: clamp(target.left - GAP - card.width, MARGIN, maxLeft) };
  }
}

/** "3 of 14" */
export const progressLabel = (current: number, total: number) => `${current} of ${total}`;
