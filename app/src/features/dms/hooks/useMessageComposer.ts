import { useCallback, useRef, useState } from "react";
import type { DmAttachment, DmMessage, SendOptions } from "../types";
import { checkFiles, checkImageFiles, fileToAttachment, imageToAttachment, MAX_FILES, MAX_IMAGES } from "../utils/dmAttachment";
import { hasContent } from "../utils/dmMessage";

/**
 * Owns the "compose a message" UI state — draft text, photos, files and a voice message
 * waiting to be sent, an optional reply target, and focusing the input — decoupled
 * from where messages actually get stored. Pass in a `send` callback (e.g.
 * useDmConversations().sendMessage) so this hook has no idea how or where messages live.
 */
export function useMessageComposer(onSend: (text: string, opts?: SendOptions) => unknown, resetKey?: string | null) {
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState<DmMessage | null>(null);
  const [attachments, setAttachments] = useState<DmAttachment[]>([]);
  const [attachError, setAttachError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  // Switching chats (a new resetKey) starts a clean composer. Reset while rendering,
  // not in an effect, so the old chat's draft never flashes in the new one.
  const [prevKey, setPrevKey] = useState(resetKey);
  if (resetKey !== prevKey) {
    setPrevKey(resetKey);
    setDraft("");
    setReplyTo(null);
    setAttachments([]);
    setAttachError("");
  }

  /** Sends the draft and anything attached (as a reply to `replyTo`, if set), then clears them all. */
  const send = useCallback(() => {
    const opts: SendOptions = { replyToMessageId: replyTo?.id, attachments };
    if (!hasContent(draft, opts)) return;

    onSend(draft, opts);
    setDraft("");
    setReplyTo(null);
    setAttachments([]);
    setAttachError("");
  }, [draft, replyTo, attachments, onSend]);

  /** Adds picked or pasted photos (up to MAX_IMAGES), resized; says why any were skipped. */
  const addImages = useCallback(
    async (files: File[]) => {
      const room = MAX_IMAGES - attachments.filter((a) => a.kind === "image").length;
      const { accepted, problem } = checkImageFiles(files, room);
      setAttachError(problem);
      if (accepted.length === 0) return;

      try {
        const added = await Promise.all(accepted.map(imageToAttachment));
        setAttachments((list) => [...list, ...added]);
      } catch {
        setAttachError("Couldn't read that image. Try a different file.");
      }
    },
    [attachments],
  );

  /** Adds picked files of any type (up to MAX_FILES); says why any were skipped. */
  const addFiles = useCallback(
    async (files: File[]) => {
      const room = MAX_FILES - attachments.filter((a) => a.kind === "file").length;
      const { accepted, problem } = checkFiles(files, room);
      setAttachError(problem);
      if (accepted.length === 0) return;

      try {
        const added = await Promise.all(accepted.map(fileToAttachment));
        setAttachments((list) => [...list, ...added]);
      } catch {
        setAttachError("Couldn't read that file. Try a different one.");
      }
    },
    [attachments],
  );

  /** A new recording replaces any voice message already waiting: one per message. */
  const setVoiceMessage = useCallback((clip: DmAttachment) => {
    setAttachError("");
    setAttachments((list) => [...list.filter((a) => a.kind !== "audio"), clip]);
  }, []);

  const removeAttachment = useCallback((id: string) => {
    setAttachments((list) => list.filter((a) => a.id !== id));
  }, []);

  /** Sets the message being replied to and focuses the input so the user can start typing immediately. */
  const startReply = useCallback((msg: DmMessage) => {
    setReplyTo(msg);
    inputRef.current?.focus();
  }, []);

  const cancelReply = useCallback(() => {
    setReplyTo(null);
  }, []);

  return {
    draft,
    setDraft,
    replyTo,
    startReply,
    cancelReply,
    send,
    inputRef,
    attachments,
    addImages,
    addFiles,
    setVoiceMessage,
    removeAttachment,
    attachError,
    setAttachError,
  };
}
