import { Link } from "react-router";
import BrandMark from "@components/BrandMark";
import UserMenuButton from "@components/UserMenuButton";
import Icon from "@icons/Icon";
import NoticeBell from "../features/announcements/components/NoticeBell";
import GlobalSearch from "../features/search/components/GlobalSearch";
import QuickTourButton from "../features/tour/components/QuickTourButton";
import type { User } from "../lib/supabase.types";
import { ADMIN_PAGES, portalPages } from "./navigation";
import type { PortalStores } from "./usePortalStores";

interface PortalHeaderProps {
  user: User;
  stores: PortalStores;
  menuOpen: boolean;
  onOpenMenu: () => void;
  /** Replays the walkthrough (from the dashboard) */
  onStartTour: () => void;
}

/**
 * Sticky top bar of the content column: on phones the ☰ menu button and the logo (a link to the dashboard),
 * today's date on wide screens with the Quick tour button next to it, then search and
 * the notifications bell to the left of the account menu.
 */
export default function PortalHeader({ user, stores, menuOpen, onOpenMenu, onStartTour }: PortalHeaderProps) {
  const isAdmin = user.role === "admin";
  const dateStr = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
  // Request History is in both lists for admins
  const pages = [...portalPages(isAdmin), ...(isAdmin ? ADMIN_PAGES : [])].filter((p, i, all) => all.findIndex((q) => q.to === p.to) === i);
  const notices = stores.announcements.anns.filter((a) => a.pinned);

  return (
    <header className="sticky top-0 z-30 flex h-15 items-center gap-2 border-b bg-surface/95 px-4 backdrop-blur-sm sm:gap-3 md:px-8">
      <button
        type="button"
        onClick={onOpenMenu}
        aria-label="Open menu"
        aria-expanded={menuOpen}
        aria-controls="portal-sidebar"
        className="flex size-9 shrink-0 items-center justify-center rounded-lg border text-ink hover:bg-hover md:hidden">
        <Icon name="menu" size={18} />
      </button>
      <Link to="/" title="Go to the dashboard" className="hidden items-center gap-2 rounded-md sm:flex md:hidden">
        <BrandMark />
        <span className="font-bold">Lalaforever Portal</span>
      </Link>
      <div className="hidden text-sm text-muted lg:block">{dateStr}</div>
      <QuickTourButton onStart={onStartTour} />

      <div className="ml-auto flex items-center gap-2 sm:gap-3">
        {/* `data-tour` marks what the walkthrough points at (features/tour/steps.ts) */}
        <div data-tour="search">
          <GlobalSearch
            pages={pages}
            tickets={stores.tickets.tickets}
            docs={stores.docs.docs}
            isAdmin={isAdmin}
            onMessage={stores.dms.openDirectWith}
          />
        </div>
        <div data-tour="notices">
          <NoticeBell notices={notices} onDismiss={stores.announcements.deleteAnn} />
        </div>
        <div data-tour="account">
          <UserMenuButton currentUser={user} />
        </div>
      </div>
    </header>
  );
}
