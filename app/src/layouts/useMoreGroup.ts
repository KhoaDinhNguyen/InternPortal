import { useState } from "react";
import { useLocation } from "react-router";
import { isMorePage } from "./navigation";

/** Whether the sidebar's "More" group was left open (per browser) */
const MORE_OPEN_KEY = "portal-sidebar-more-open";

function readOpen() {
  try {
    return localStorage.getItem(MORE_OPEN_KEY) === "true";
  } catch {
    return false;
  }
}

function writeOpen(open: boolean) {
  try {
    localStorage.setItem(MORE_OPEN_KEY, String(open));
  } catch {
    // Storage blocked (private mode): the group still opens and closes, it just isn't remembered
  }
}

/**
 * Open / closed state of the sidebar's "More" group, remembered between visits (closed at first).
 * Going to one of its pages some other way (search, a link) opens it, so the current page is
 * always visible in the menu. `forced` opens it without remembering it (the quick tour
 * pointing at one of its tabs).
 */
export function useMoreGroup(forced: boolean) {
  const { pathname } = useLocation();
  // Arriving straight on one of its pages (a reload, a shared link) shows it open too
  const [open, setOpen] = useState(() => readOpen() || isMorePage(pathname));
  const [prevPath, setPrevPath] = useState(pathname);

  // Adjusted while rendering (not in an effect) when the page changes
  if (pathname !== prevPath) {
    setPrevPath(pathname);
    if (isMorePage(pathname) && !open) {
      setOpen(true);
      writeOpen(true);
    }
  }

  function toggle() {
    const next = !open;
    setOpen(next);
    writeOpen(next);
  }

  return { expanded: open || forced, toggle };
}
