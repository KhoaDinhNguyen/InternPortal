import { useCallback, useState } from "react";
import { Outlet } from "react-router";
import { useAuth } from "../features/login/useAuth";
import Walkthrough from "../features/tour/components/Walkthrough";
import { useTour } from "../features/tour/hooks";
import type { User } from "../lib/supabase.types";
import { navTarget } from "../features/tour/steps";
import { sidebarSections } from "./navigation";
import PortalHeader from "./PortalHeader";
import PortalSidebar from "./PortalSidebar";
import { usePortalStores } from "./usePortalStores";

/**
 * Shell for the signed-in portal pages: sidebar on the left (a slide-in menu on
 * small screens), header + page on the right. Pages read the shared feature
 * stores with `usePortal()`.
 */
export default function PortalLayout() {
  const { user } = useAuth();
  if (!user) return null;
  return <PortalShell user={user} />;
}

function PortalShell({ user }: { user: User }) {
  const stores = usePortalStores();
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = useCallback(() => setMenuOpen(false), []);

  const isAdmin = user.role === "admin";
  // The walkthrough visits the sidebar tabs in the order the sidebar shows them
  const sections = sidebarSections(isAdmin);
  const tour = useTour(user, [...sections.main, ...sections.more, ...sections.admin], stores.announcements.canPost);
  // On phones the menu slides open while the tour points at its tabs, and "More" unfolds for its own
  const showingTab = tour.open && tour.step?.placement === "side";
  const showingMoreTab = showingTab && sections.more.some((p) => navTarget(p.to) === tour.step?.target);

  return (
    <div className="flex min-h-screen">
      <PortalSidebar
        isAdmin={isAdmin}
        unreadMessages={stores.dms.totalUnread}
        openTickets={stores.tickets.openCount}
        pendingRequests={stores.pendingRequests}
        open={menuOpen || showingTab}
        onClose={closeMenu}
        revealMore={showingMoreTab}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <PortalHeader
          user={user}
          stores={stores}
          menuOpen={menuOpen}
          onOpenMenu={() => setMenuOpen(true)}
          onStartTour={tour.start}
        />
        {/* The one page inset for every page (matches the header's side padding). Pages are
            `w-full` with a max width, and items-center centers them horizontally on wide screens.
            Flex column so a page can fill the remaining height with flex-1 (Messages does). */}
        <main className="flex w-full flex-1 flex-col items-center px-4 py-6 md:px-8">
          <Outlet context={stores} />
        </main>
      </div>

      {tour.open && <Walkthrough tour={tour} />}
    </div>
  );
}
