import { useEffect } from "react";
import { Link, NavLink } from "react-router";
import BrandMark from "@components/BrandMark";
import Icon from "@icons/Icon";
import { cn } from "@lib/cn";
import { navTarget } from "../features/tour/steps";
import { ChevronDown } from "lucide-react";
import { sidebarSections, type NavItem } from "./navigation";
import { useMoreGroup } from "./useMoreGroup";

interface PortalSidebarProps {
  isAdmin: boolean;
  unreadMessages: number;
  openTickets: number;
  /** Requests waiting for review (everyone's for admins, the user's own otherwise) */
  pendingRequests: number;
  /** Phones and small tablets: the menu is open (it slides in over the page) */
  open: boolean;
  onClose: () => void;
  /** The quick tour is pointing at a tab in the "More" group: show it open */
  revealMore?: boolean;
}

const BADGE_LABELS = {
  unreadMessages: "unseen messages",
  openTickets: "open tickets",
  pendingRequests: "requests waiting for review",
} as const;

/** Sidebar link with its icon, edge to edge with square corners; the current page gets a filled background and a blue bar */
function SidebarLink({ item, count, onNavigate }: { item: NavItem; count: number; onNavigate: () => void }) {
  return (
    <NavLink
      to={item.to}
      end
      onClick={onNavigate}
      data-tour={navTarget(item.to)}
      className={({ isActive }) =>
        cn(
          "group flex items-center gap-3 border-l-4 py-2 pr-4 pl-3 text-sm transition-colors",
          isActive ? "border-primary bg-primary-light font-semibold text-primary" : "border-transparent font-medium text-ink hover:bg-slate-200/60",
        )
      }>
      {({ isActive }) => (
        <>
          <Icon name={item.icon} className={cn("shrink-0", isActive ? "text-primary" : "text-muted group-hover:text-ink")} />
          <span className="min-w-0 flex-1 truncate">{item.label}</span>
          {count > 0 && item.badge && (
            <span
              aria-label={`${count} ${BADGE_LABELS[item.badge]}`}
              className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-2xs font-bold text-white">
              {count}
            </span>
          )}
        </>
      )}
    </NavLink>
  );
}

/**
 * Left sidebar: the logo, the everyday pages (each with an icon; Direct Messages shows unread
 * messages), then right after Events a "More" dropdown with the pages used now and then
 * (Organization/Team, Request History, Forms, Tickets), and for admins the admin pages under
 * an "Admin" heading.
 * The group folds away and stays as it was left; folded, it shows the total of its counts
 * (waiting requests, open tickets) so nothing needing attention is hidden.
 * On wide screens it's always shown; below `md` it's a menu that slides in from the left
 * (opened from the ☰ button in the top bar) and closes on a link, the backdrop or Escape.
 */
export default function PortalSidebar({ isAdmin, unreadMessages, openTickets, pendingRequests, open, onClose, revealMore = false }: PortalSidebarProps) {
  const counts = { unreadMessages, openTickets, pendingRequests };
  const countOf = (item: NavItem) => (item.badge ? counts[item.badge] : 0);
  const sections = sidebarSections(isAdmin);
  const more = useMoreGroup(revealMore);
  const moreCounts = sections.more.filter((item) => item.badge && countOf(item) > 0);
  const moreTotal = moreCounts.reduce((sum, item) => sum + countOf(item), 0);
  const moreSummary = moreCounts.map((item) => `${countOf(item)} ${item.badge ? BADGE_LABELS[item.badge] : ""}`).join(", ");

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <>
      {open && <div aria-hidden="true" onClick={onClose} className="fixed inset-0 z-40 bg-slate-900/35 md:hidden" />}

      <aside
        id="portal-sidebar"
        aria-label="Main menu"
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-72 shrink-0 flex-col overflow-y-auto border-r border-slate-200 bg-slate-50 pt-4 pb-6 shadow-xl",
          "md:sticky md:top-0 md:z-auto md:flex md:h-screen md:w-60 md:shadow-none",
          open ? "flex max-md:animate-[drawer-in_0.2s_ease-out]" : "hidden",
        )}>
        <div className="mb-5 flex items-center gap-2.5 px-4">
          {/* The logo goes back to the dashboard */}
          <Link to="/" onClick={onClose} title="Go to the dashboard" className="flex flex-1 items-center gap-2.5 rounded-md">
            <BrandMark />
            <span className="font-bold">Lalaforever Portal</span>
          </Link>
          <button type="button" onClick={onClose} aria-label="Close menu" className="rounded-md p-1 text-muted hover:bg-slate-200 md:hidden">
            <Icon name="close" size={18} />
          </button>
        </div>

        <nav aria-label="Pages" className="flex flex-col gap-0.5">
          {sections.main.map((item) => (
            <SidebarLink key={item.to} item={item} count={countOf(item)} onNavigate={onClose} />
          ))}

          {/* "More", right after Events: opens downward, its pages listed under it in the same column as the others */}
          <button
            type="button"
            onClick={more.toggle}
            aria-expanded={more.expanded}
            aria-controls="sidebar-more-pages"
            className="group flex items-center gap-3 border-l-4 border-transparent py-2 pr-4 pl-3 text-left text-sm font-medium text-ink transition-colors hover:bg-slate-200/60">
            <span className="min-w-0 flex-1">More</span>
            {/* Folded: what's waiting inside, added up */}
            {!more.expanded && moreTotal > 0 && (
              <>
                <span
                  aria-hidden="true"
                  title={moreSummary}
                  className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-2xs font-bold text-white">
                  {moreTotal}
                </span>
                <span className="sr-only">, {moreSummary}</span>
              </>
            )}
            <ChevronDown aria-hidden="true" size={16} className={cn("shrink-0 text-muted transition-transform", more.expanded && "rotate-180")} />
          </button>
          <div id="sidebar-more-pages" hidden={!more.expanded} className="flex flex-col gap-0.5">
            {sections.more.map((item) => (
              <SidebarLink key={item.to} item={item} count={countOf(item)} onNavigate={onClose} />
            ))}
          </div>
        </nav>

        {isAdmin && (
          <nav aria-labelledby="admin-nav-heading" className="mt-6 flex flex-col gap-0.5 border-t border-slate-200 pt-4">
            <h2 id="admin-nav-heading" className="mb-1.5 px-4 text-xs font-semibold text-muted">
              Admin
            </h2>
            {sections.admin.map((item) => (
              <SidebarLink key={item.to} item={item} count={countOf(item)} onNavigate={onClose} />
            ))}
          </nav>
        )}

      </aside>
    </>
  );
}
