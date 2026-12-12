import { useCallback, useRef, useState } from "react";
import CloseIcon from "@icons/CloseIcon";
import { cn } from "@lib/cn";
import { ToastContext, type Toast, type ToastTone } from "./toastContext";

/** How long a toast stays up */
const TOAST_MS = 3500;
/** Older toasts drop off when more than this many are showing */
const MAX_TOASTS = 3;

/**
 * Save confirmations ("Schedule saved", "Ticket claimed") shown the same way on
 * every page: bottom-right, read out by screen readers, gone after a few seconds.
 */
export default function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => setToasts((ts) => ts.filter((t) => t.id !== id)), []);

  const show = useCallback(
    (message: string, tone: ToastTone = "success") => {
      const id = nextId.current++;
      setToasts((ts) => [...ts.slice(-(MAX_TOASTS - 1)), { id, message, tone }]);
      setTimeout(() => dismiss(id), TOAST_MS);
    },
    [dismiss],
  );

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div role="status" aria-live="polite" className="pointer-events-none fixed right-4 bottom-4 z-200 flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cn(
              "pointer-events-auto flex animate-[toast-in_0.18s_ease-out] items-start gap-2.5 rounded-card border bg-surface px-3.5 py-3 text-sm shadow-lg",
              t.tone === "error" ? "border-red-200" : "border-line",
            )}>
            {t.tone === "error" && <span className="mt-px shrink-0 font-bold text-danger">!</span>}
            <span className="min-w-0 flex-1 font-semibold">{t.message}</span>
            <button type="button" onClick={() => dismiss(t.id)} aria-label="Dismiss notification" className="mt-0.5 shrink-0 text-muted hover:text-ink">
              <CloseIcon size={10} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
