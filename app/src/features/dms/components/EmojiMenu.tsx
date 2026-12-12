import { lazy, Suspense, useEffect, useRef, useState } from "react";
import Icon from "@icons/Icon";
import { cn } from "@lib/cn";
import { readTheme } from "../../settings/utils";

// The picker and its emoji list are large, so they load the first time the menu opens
const EmojiPicker = lazy(() => import("emoji-picker-react"));

/** Same corner radius as the app's cards (`--radius-card`) instead of the picker's own rounder one */
const PICKER_STYLE = { "--epr-picker-border-radius": "var(--radius-card)" } as React.CSSProperties;

interface EmojiMenuProps {
  /** Called with the chosen emoji (e.g. "😀"); the menu closes after a pick */
  onPick: (emoji: string) => void;
  /** Which edge of the button the menu lines up with ("right" when the button sits at the right of the row) */
  align?: "left" | "right";
}

/**
 * Smiley button next to the message box. Opens an emoji menu above it (search, categories,
 * skin tones). Closes on a pick, a click outside, or Escape.
 */
export default function EmojiMenu({ onPick, align = "left" }: EmojiMenuProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Add emoji"
        aria-expanded={open}
        aria-haspopup="dialog"
        className={cn(
          "flex size-10 items-center justify-center rounded-xl text-muted transition-colors hover:bg-hover hover:text-primary",
          open && "bg-primary-light text-primary",
        )}>
        <Icon name="smile" size={22} />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Emoji picker"
          className={cn("absolute bottom-full z-50 mb-2 rounded-card shadow-xl", align === "right" ? "right-0" : "left-0")}>
          <Suspense
            fallback={
              <div className="flex h-95 w-80 items-center justify-center rounded-card border bg-surface text-caption text-muted">
                Loading emojis…
              </div>
            }>
            <EmojiPicker
              onEmojiClick={(data) => {
                setOpen(false);
                onPick(data.emoji);
              }}
              emojiStyle="native"
              colorScheme={readTheme()}
              previewConfig={{ showPreview: false }}
              searchPlaceholder="Search emoji"
              autoFocusSearch
              lazyLoadEmojis
              width={320}
              height={380}
              style={PICKER_STYLE}
            />
          </Suspense>
        </div>
      )}
    </div>
  );
}
