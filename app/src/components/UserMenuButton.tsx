import { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router";

import Avatar from "@icons/Avatar";
import { cn } from "@lib/cn";
import { ROLE_LABELS, ROLE_BADGE_CLASSES } from "../features/login/mockData";
import { authApi } from "../lib/authApi";
import type { User } from "../lib/supabase.types";
import { useTitles } from "../features/titles/hooks";
import NotificationSettingsModal from "../features/settings/components/NotificationSettingsModal";
import ThemeSwitch from "../features/settings/components/ThemeSwitch";

interface UserMenuButtonProps {
  currentUser: User;
}

const MENU_ITEM = "flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm transition-colors";

export default function UserMenuButton({ currentUser }: UserMenuButtonProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { nameOf } = useTitles();
  const title = nameOf(currentUser.titleId);

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    }

    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  async function handleLogout() {
    setLoading(true);
    const { error } = await authApi.signOut();

    if (error) {
      setLoading(false);
      alert("Couldn't log out. Please try again.");
      return;
    }
  }

  // Request History (and Admin) are reached from the sidebar
  const items = [{ label: "My profile", to: "/profile" }];

  return (
    <div ref={menuRef} className="relative">
      <button
        onClick={() => setMenuOpen((o) => !o)}
        aria-expanded={menuOpen}
        className={cn(
          "flex items-center gap-2 rounded-xl border-2 bg-primary-light px-2.5 py-1",
          menuOpen ? "border-primary" : "border-transparent",
        )}>
        <Avatar name={currentUser.profile?.name ?? currentUser.email} size={28} src={currentUser.avatarUrl} />
        {/* Name and role are hidden on phones to keep the header on one line */}
        <div className="hidden text-left sm:block">
          <div className="text-sm leading-tight font-semibold">
            {currentUser.profile?.preferredName ?? currentUser.profile?.name ?? currentUser.email}
          </div>
          {currentUser.role && (
            <div className="text-xs text-primary">
              {title ? `${title} · ` : ""}
              {ROLE_LABELS[currentUser.role]}
            </div>
          )}
        </div>
        <span className={cn("ml-0.5 text-2xs transition-transform", menuOpen && "rotate-180")}>▾</span>
      </button>

      {menuOpen && (
        <div className="absolute top-full right-0 z-50 mt-2 min-w-60 overflow-hidden rounded-card border bg-surface shadow-lg">
          {/* Profile info header */}
          <div className="border-b border-divider px-4 pt-3.5 pb-2.5">
            <div className="text-sm font-bold">{currentUser.profile?.name ?? currentUser.email}</div>
            <div className="mt-0.5 text-xs text-muted">{currentUser.email}</div>
            {currentUser.role && (
              <span
                className={cn(
                  "mt-1.5 inline-block rounded-sm px-2 py-0.5 text-2xs font-bold tracking-wider",
                  ROLE_BADGE_CLASSES[currentUser.role],
                )}>
                {ROLE_LABELS[currentUser.role].toUpperCase()}
              </span>
            )}
          </div>

          {/* Menu items */}
          {items.map((item) => (
            <button
              key={item.label}
              onClick={() => {
                setMenuOpen(false);
                navigate(item.to);
              }}
              className={cn(MENU_ITEM, "hover:bg-hover")}>
              {item.label}
            </button>
          ))}

          {/* Settings: theme applies straight away; notifications open a dialog */}
          <div className="border-t border-divider pt-2">
            <div className="px-4 pb-1 text-2xs font-bold tracking-wider text-subtle uppercase">Settings</div>
            <div className="flex items-center justify-between gap-4 px-4 py-1.5 text-sm">
              <span>Theme</span>
              <ThemeSwitch />
            </div>
            <button
              onClick={() => {
                setMenuOpen(false);
                setNotificationsOpen(true);
              }}
              className={cn(MENU_ITEM, "hover:bg-hover")}>
              Notifications
            </button>
          </div>

          <div className="border-t border-divider">
            <button
              onClick={() => {
                setMenuOpen(false);
                handleLogout();
              }}
              disabled={loading}
              className={cn(MENU_ITEM, "text-danger hover:bg-red-50")}>
              {loading ? "Signing out…" : "Sign out"}
            </button>
          </div>
        </div>
      )}

      {/* Portalled: the header's backdrop blur would otherwise trap the fixed dialog inside the header */}
      {notificationsOpen &&
        createPortal(<NotificationSettingsModal role={currentUser.role} onClose={() => setNotificationsOpen(false)} />, document.body)}
    </div>
  );
}
