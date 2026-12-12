import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import TagBadge from "@components/badges/TagBadge";
import CloseIcon from "@icons/CloseIcon";
import Icon from "@icons/Icon";
import { cn } from "@lib/cn";
import type { Announcement } from "../types";

interface NoticeBellProps {
  /** Personal notices (pinned announcements): request decisions, tickets, events… */
  notices: Announcement[];
  onDismiss: (id: number) => void;
}

/**
 * Top-bar bell with the number of personal notices. Opens a list of them: each links to
 * where it can be acted on (or the dashboard) and can be dismissed. Closes on a click
 * outside, Escape, or choosing a notice.
 */
export default function NoticeBell({ notices, onDismiss }: NoticeBellProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const count = notices.length;

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={count ? `Notifications, ${count} new` : "Notifications"}
        className={cn(
          "relative flex size-9 items-center justify-center rounded-lg border transition-colors hover:bg-hover",
          open ? "border-primary bg-primary-light text-primary" : "bg-surface text-ink",
        )}>
        <Icon name="bell" size={18} />
        {count > 0 && (
          <span className="absolute -top-1.5 -right-1.5 inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-danger px-1 text-2xs font-bold text-white ring-2 ring-surface">
            {count > 9 ? "9+" : count}
          </span>
        )}
      </button>

      {open && (
        <div role="dialog" aria-label="Notifications" className="absolute top-full right-0 z-50 mt-2 w-[min(24rem,calc(100vw-2rem))] overflow-hidden rounded-card border bg-surface shadow-xl">
          <div className="flex items-center justify-between border-b border-divider px-4 py-3">
            <h2 className="font-bold">Notifications</h2>
            {count > 0 && <span className="text-xs text-muted">{count} new</span>}
          </div>

          {count === 0 ? (
            <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
              <span className="flex size-10 items-center justify-center rounded-full bg-primary-light text-primary">
                <Icon name="bell" size={18} />
              </span>
              <p className="text-sm font-semibold">You're all caught up</p>
            </div>
          ) : (
            <ul className="max-h-[min(26rem,65vh)] divide-y divide-divider overflow-y-auto">
              {notices.map((n) => (
                <li key={n.id} className="group relative flex items-start gap-2 px-4 py-3 hover:bg-hover">
                  <Link to={n.action?.to ?? "/"} onClick={() => setOpen(false)} className="min-w-0 flex-1">
                    <span className="mb-1 flex items-center gap-2">
                      <TagBadge label={n.tag} />
                      <span className="text-xs text-muted">{n.date}</span>
                    </span>
                    <span className="block text-sm leading-snug font-semibold">{n.title}</span>
                    {n.action && <span className="mt-0.5 block text-xs font-semibold text-primary">{n.action.label}</span>}
                  </Link>
                  <button
                    type="button"
                    onClick={() => onDismiss(n.id)}
                    aria-label={`Dismiss ${n.title}`}
                    className="mt-0.5 shrink-0 rounded p-1 text-muted hover:bg-surface hover:text-danger">
                    <CloseIcon size={10} />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <Link to="/" onClick={() => setOpen(false)} className="block border-t border-divider px-4 py-2.5 text-center text-sm font-semibold text-primary hover:bg-hover">
            See all announcements
          </Link>
        </div>
      )}
    </div>
  );
}
