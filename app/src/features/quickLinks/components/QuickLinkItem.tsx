import type { QuickLink } from "../types";

/**
 * Renders one shortcut in the nav bar: pale blue with dark text, a little darker on hover.
 * Opens in a new tab. Links are added, removed and reordered in the Update quick links dialog.
 */
export default function QuickLinkItem({ link }: { link: QuickLink }) {
  return (
    <a
      href={link.url}
      target="_blank"
      rel="noreferrer"
      className="rounded-card border border-primary/15 bg-primary-light px-2.5 py-1.5 text-sm font-semibold whitespace-nowrap text-ink transition-colors hover:border-primary/30 hover:bg-divider">
      {link.label}
    </a>
  );
}
