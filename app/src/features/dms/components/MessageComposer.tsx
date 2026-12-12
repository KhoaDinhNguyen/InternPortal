import { type ClipboardEvent, type KeyboardEvent, type RefObject } from "react";
import { FileText, Mic, X } from "lucide-react";

import { cn } from "@lib/cn";
import { inputClass, primaryButtonClass } from "@styles/ui";
import { useVoiceRecorder } from "../hooks/useVoiceRecorder";
import type { DmAttachment, DmMessage } from "../types";
import { formatClipLength, messagePreview } from "../utils/dmFormat";
import { formatFileSize, MAX_FILES, MAX_IMAGES, MAX_VOICE_SECONDS } from "../utils/dmAttachment";
import AttachMenu from "./AttachMenu";
import EmojiMenu from "./EmojiMenu";

interface MessageComposerProps {
  authId: string;
  placeholder: string;
  draft: string;
  replyTo: DmMessage | null;
  inputRef: RefObject<HTMLInputElement | null>;
  onDraftChange: (text: string) => void;
  onSend: () => void;
  onCancelReply: () => void;
  /** Photos, files and the voice message waiting to be sent */
  attachments: DmAttachment[];
  onAddImages: (files: File[]) => void;
  onAddFiles: (files: File[]) => void;
  onVoiceMessage: (clip: DmAttachment) => void;
  onRemoveAttachment: (id: string) => void;
  /** Why a photo or file couldn't be attached, or "" */
  attachError: string;
}

/** Square icon button in the composer row */
const toolClass = "flex size-10 shrink-0 items-center justify-center rounded-xl text-muted transition-colors hover:bg-hover hover:text-primary disabled:opacity-50";

/**
 * Bottom-of-thread composer: optional reply bar, photos / files / voice message waiting to be
 * sent, then attach (a menu: Files or Images), record voice, the text input, the emoji menu
 * and Send. Text and attachments go out together in one message. While recording, the row
 * shows the timer with Cancel / Stop.
 */
export default function MessageComposer(props: MessageComposerProps) {
  const { placeholder, draft, onDraftChange, onSend, replyTo, onCancelReply, inputRef, authId } = props;
  const { attachments, onAddImages, onAddFiles, onVoiceMessage, onRemoveAttachment, attachError } = props;
  const voice = useVoiceRecorder(onVoiceMessage);

  const photoCount = attachments.filter((a) => a.kind === "image").length;
  const fileCount = attachments.filter((a) => a.kind === "file").length;
  const canSend = !!draft.trim() || attachments.length > 0;
  const problem = voice.error || attachError;

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      onSend();
    }
  }

  /** Pasting a screenshot attaches it like a picked photo */
  function handlePaste(e: ClipboardEvent<HTMLInputElement>) {
    const files = Array.from(e.clipboardData.files).filter((f) => f.type.startsWith("image/"));
    if (files.length === 0) return;
    e.preventDefault();
    onAddImages(files);
  }

  /** Puts the emoji where the cursor was (replacing any selected text), then puts the cursor after it */
  function insertEmoji(emoji: string) {
    const input = inputRef.current;
    const start = input?.selectionStart ?? draft.length;
    const end = input?.selectionEnd ?? draft.length;
    onDraftChange(draft.slice(0, start) + emoji + draft.slice(end));
    const caret = start + emoji.length;
    requestAnimationFrame(() => {
      input?.focus();
      input?.setSelectionRange(caret, caret);
    });
  }

  return (
    <>
      {replyTo && <ReplyBar authId={authId} replyTo={replyTo} onCancel={onCancelReply} />}

      {attachments.length > 0 && (
        <ul aria-label="Attachments to send" className="flex shrink-0 flex-wrap items-center gap-2 border-t border-divider px-5 pt-3">
          {attachments.map((a) => (
            <li key={a.id} className="relative">
              {a.kind === "image" ? (
                <img src={a.url} alt={a.name} className="size-16 rounded-lg border object-cover" />
              ) : a.kind === "file" ? (
                <div className="flex h-16 max-w-56 items-center gap-2 rounded-lg border bg-hover py-1 pr-7 pl-2.5">
                  <FileText size={22} aria-hidden="true" className="shrink-0 text-primary" />
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-semibold" title={a.name}>
                      {a.name}
                    </span>
                    <span className="block text-2xs text-muted">{formatFileSize(a.size ?? 0)}</span>
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-2 rounded-lg border bg-hover py-1 pr-8 pl-2">
                  <audio controls src={a.url} preload="metadata" aria-label="Voice message to send" className="h-8 w-52" />
                  <span className="text-2xs text-muted">{formatClipLength(a.durationSec ?? 0)}</span>
                </div>
              )}
              <button
                type="button"
                onClick={() => onRemoveAttachment(a.id)}
                aria-label={a.kind === "audio" ? "Remove voice message" : `Remove ${a.kind === "image" ? "photo" : "file"} ${a.name}`}
                className="absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full border bg-surface text-muted shadow-sm hover:text-danger">
                <X size={12} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {problem && (
        <p role="alert" className="shrink-0 px-5 pt-2 text-xs text-danger">
          {problem}
        </p>
      )}

      {voice.recording ? (
        <div className="flex shrink-0 items-center gap-3 px-5 py-3">
          <span aria-hidden="true" className="size-2.5 animate-pulse rounded-full bg-danger" />
          <span role="status" className="flex-1 text-sm">
            Recording… <span className="font-semibold tabular-nums">{formatClipLength(voice.elapsed)}</span>
            <span className="text-xs text-subtle"> / {formatClipLength(MAX_VOICE_SECONDS)}</span>
          </span>
          <button type="button" onClick={voice.cancel} className="rounded-xl border px-4 py-2 text-sm font-semibold hover:bg-hover">
            Cancel
          </button>
          <button type="button" onClick={voice.stop} className={cn(primaryButtonClass, "rounded-xl px-4.5")}>
            Stop
          </button>
        </div>
      ) : (
        <div className="flex shrink-0 items-center gap-1 px-5 py-3">
          <AttachMenu
            onAddFiles={onAddFiles}
            onAddImages={onAddImages}
            filesFull={fileCount >= MAX_FILES}
            imagesFull={photoCount >= MAX_IMAGES}
            filesLimit={`Up to ${MAX_FILES} files per message`}
            imagesLimit={`Up to ${MAX_IMAGES} photos per message`}
          />
          <button type="button" onClick={voice.start} aria-label="Record a voice message" title="Record a voice message" className={toolClass}>
            <Mic size={20} aria-hidden="true" />
          </button>
          <input
            ref={inputRef}
            value={draft}
            onChange={(e) => onDraftChange(e.target.value)}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            placeholder={placeholder}
            aria-label="Message"
            className={cn(inputClass, "mx-1 min-w-0 flex-1 rounded-xl px-3.5")}
          />
          <EmojiMenu onPick={insertEmoji} align="right" />
          <button onClick={onSend} disabled={!canSend} className={cn(primaryButtonClass, "rounded-xl px-4.5")}>
            Send
          </button>
        </div>
      )}
    </>
  );
}

interface ReplyBarProps {
  authId: string;
  replyTo: DmMessage;
  onCancel: () => void;
}

/** The "Replying to X: ..." strip shown above the composer input. */
export function ReplyBar({ authId, replyTo, onCancel }: ReplyBarProps) {
  return (
    <div className="flex items-center gap-2.5 border-t border-divider bg-hover px-5 py-2">
      <div className="flex-1 border-l-3 border-primary pl-2 text-caption">
        Replying to{" "}
        <strong>{replyTo.senderId === authId ? "yourself" : (replyTo.senderName ?? "Former member")}</strong>:{" "}
        {messagePreview(replyTo)}
      </div>

      <button onClick={onCancel} className="text-xs font-semibold text-muted hover:text-primary">
        Cancel
      </button>
    </div>
  );
}
