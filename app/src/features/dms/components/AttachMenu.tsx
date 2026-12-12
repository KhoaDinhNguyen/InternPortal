import { useEffect, useRef, useState } from "react";
import { Paperclip } from "lucide-react";
import { cn } from "@lib/cn";

interface AttachMenuProps {
  onAddImages: (files: File[]) => void;
  onAddFiles: (files: File[]) => void;
  /** No more photos fit in this message */
  imagesFull: boolean;
  /** No more files fit in this message */
  filesFull: boolean;
  /** Shown as the reason when an option is full */
  imagesLimit: string;
  filesLimit: string;
}

const itemClass = "block w-full px-4 py-2 text-left text-sm transition-colors hover:bg-hover focus:bg-hover focus:outline-none disabled:opacity-50";

/**
 * Paperclip button in the composer. Opens a small menu above it: "Files" (any type, e.g. a PDF
 * or a document) or "Images" (photos, resized before sending), each opening the file picker.
 * Arrow keys move between the two; Escape or a click outside closes it.
 */
export default function AttachMenu({ onAddImages, onAddFiles, imagesFull, filesFull, imagesLimit, filesLimit }: AttachMenuProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const filesRef = useRef<HTMLInputElement>(null);
  const imagesRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    // Keyboard users land on the first option
    menuRef.current?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus();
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

  function moveFocus(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const items = Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? []);
    const at = items.indexOf(document.activeElement as HTMLButtonElement);
    items[(at + (e.key === "ArrowDown" ? 1 : items.length - 1)) % items.length]?.focus();
  }

  function pick(input: HTMLInputElement | null) {
    setOpen(false);
    input?.click();
  }

  /** Hands the picked files on, then clears the input so picking the same file again still works */
  const onPicked = (add: (files: File[]) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
    add(Array.from(e.target.files ?? []));
    e.target.value = "";
  };

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Attach files or images"
        title="Attach"
        aria-haspopup="menu"
        aria-expanded={open}
        className={cn(
          "flex size-10 items-center justify-center rounded-xl text-muted transition-colors hover:bg-hover hover:text-primary",
          open && "bg-primary-light text-primary",
        )}>
        <Paperclip size={20} aria-hidden="true" />
      </button>

      {open && (
        <div
          ref={menuRef}
          role="menu"
          aria-label="Attach"
          onKeyDown={moveFocus}
          className="absolute bottom-full left-0 z-50 mb-2 w-44 overflow-hidden rounded-card border bg-surface py-1 shadow-lg">
          <button type="button" role="menuitem" disabled={filesFull} title={filesFull ? filesLimit : undefined} onClick={() => pick(filesRef.current)} className={itemClass}>
            Files
          </button>
          <button type="button" role="menuitem" disabled={imagesFull} title={imagesFull ? imagesLimit : undefined} onClick={() => pick(imagesRef.current)} className={itemClass}>
            Images
          </button>
        </div>
      )}

      <input ref={filesRef} type="file" multiple hidden onChange={onPicked(onAddFiles)} />
      <input ref={imagesRef} type="file" accept="image/*" multiple hidden onChange={onPicked(onAddImages)} />
    </div>
  );
}
