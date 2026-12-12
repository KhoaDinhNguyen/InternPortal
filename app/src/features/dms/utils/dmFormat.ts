import type { DmMessage, DmUser } from "../types";

/** "3:45 PM" for today, "Jun 12" otherwise. */
export function formatDmTime(iso: string): string {
  const d = new Date(iso);
  const now = new Date();

  const isToday = d.toDateString() === now.toDateString();

  return isToday
    ? d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
    : d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function senderDisplayName(senderId: string, usersById: Record<string, DmUser>): string {
  return usersById[senderId]?.displayName ?? senderId;
}

export const QUICK_REACTIONS = ["👍", "❤️", "😂", "🎉", "🙏"] as const;

/** "0:07", "1:42" */
export function formatClipLength(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/**
 * One-line stand-in for a message in previews (conversation list, reply bar):
 * its text, or what it carries when there is no text ("Photo", "3 photos", "report.pdf", "2 files", "Voice message").
 */
export function messagePreview(msg: Pick<DmMessage, "text" | "attachments" | "isDeleted">): string {
  if (msg.isDeleted) return "Message deleted";
  if (msg.text?.trim()) return msg.text;

  const attachments = msg.attachments ?? [];
  const photos = attachments.filter((a) => a.kind === "image").length;
  if (photos > 0) return photos === 1 ? "Photo" : `${photos} photos`;
  const files = attachments.filter((a) => a.kind === "file");
  if (files.length > 0) return files.length === 1 ? files[0].name : `${files.length} files`;
  if (attachments.some((a) => a.kind === "audio")) return "Voice message";
  return "";
}
