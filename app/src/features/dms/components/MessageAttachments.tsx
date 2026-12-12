import { useState } from "react";
import { createPortal } from "react-dom";
import { Download, FileText } from "lucide-react";
import Modal from "@components/Modal";
import CloseIcon from "@icons/CloseIcon";
import { cn } from "@lib/cn";
import { iconButtonClass } from "@styles/ui";
import type { DmAttachment } from "../types";
import { formatFileSize } from "../utils/dmAttachment";
import { formatClipLength } from "../utils/dmFormat";

interface MessageAttachmentsProps {
  attachments: DmAttachment[];
  isMine: boolean;
}

/**
 * Photos, files and voice message of one message, above its text bubble. One photo shows large,
 * several sit in a 2-column grid; clicking a photo opens it full size. Each file is a card that
 * downloads it.
 */
export default function MessageAttachments({ attachments, isMine }: MessageAttachmentsProps) {
  const [open, setOpen] = useState<DmAttachment | null>(null);
  const photos = attachments.filter((a) => a.kind === "image");
  const clips = attachments.filter((a) => a.kind === "audio");
  const files = attachments.filter((a) => a.kind === "file");

  return (
    <div className={cn("flex flex-col gap-1", isMine ? "items-end" : "items-start")}>
      {photos.length > 0 && (
        <div className={cn("grid gap-1", photos.length > 1 && "grid-cols-2")}>
          {photos.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setOpen(p)}
              aria-label={`Open photo ${p.name}`}
              className="overflow-hidden rounded-xl border">
              <img
                src={p.url}
                alt={p.name}
                className={cn("block object-cover", photos.length > 1 ? "size-32" : "max-h-72 max-w-64")}
              />
            </button>
          ))}
        </div>
      )}

      {files.map((f) => (
        <a
          key={f.id}
          href={f.url}
          download={f.name}
          aria-label={`Download ${f.name}${f.size ? `, ${formatFileSize(f.size)}` : ""}`}
          className={cn(
            "flex w-64 max-w-full items-center gap-2.5 rounded-2xl border px-3 py-2 transition-colors",
            isMine ? "border-primary bg-primary text-white hover:bg-primary-dark" : "bg-divider hover:bg-hover",
          )}>
          <FileText size={22} aria-hidden="true" className="shrink-0" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold">{f.name}</span>
            {f.size !== undefined && <span className={cn("block text-2xs", isMine ? "text-white/80" : "text-muted")}>{formatFileSize(f.size)}</span>}
          </span>
          <Download size={16} aria-hidden="true" className="shrink-0" />
        </a>
      ))}

      {clips.map((c) => (
        <div key={c.id} className={cn("flex items-center gap-2 rounded-2xl px-2 py-1", isMine ? "bg-primary" : "bg-divider")}>
          <audio controls src={c.url} preload="metadata" aria-label="Voice message" className="h-8 w-56" />
          <span className={cn("pr-1 text-2xs", isMine && "text-white")}>{formatClipLength(c.durationSec ?? 0)}</span>
        </div>
      ))}

      {/* Portalled so it covers the page, not just the chat column */}
      {open &&
        createPortal(
          <Modal onClose={() => setOpen(null)} widthClass="max-w-4xl" label={`Photo ${open.name}`}>
            <div className="flex items-center justify-between gap-3 border-b px-4 py-2.5">
              <span className="truncate text-sm font-semibold">{open.name}</span>
              <button type="button" onClick={() => setOpen(null)} aria-label="Close photo" className={iconButtonClass}>
                <CloseIcon size={12} />
              </button>
            </div>
            <img src={open.url} alt={open.name} className="mx-auto block max-h-[75vh] w-auto" />
          </Modal>,
          document.body,
        )}
    </div>
  );
}
