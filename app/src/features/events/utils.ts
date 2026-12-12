import { MAX_EVENT_DESCRIPTION, MAX_EVENT_TITLE } from "./mockData";
import type { EventContact, EventDraft } from "./types";

export const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
export const isPhone = (value: string) => /^[+()\-.\s\d]{7,}$/.test(value.trim()) && /\d{7,}/.test(value.replace(/\D/g, ""));

/** Why a contact can't be saved, or null. `n` is its place in the list (1-based) */
export function contactError(contact: EventContact, n: number): string | null {
  const who = contact.name.trim() || `Contact ${n}`;
  if (!contact.name.trim()) return `Enter a name for contact ${n}`;
  if (!contact.email.trim() && !contact.phone.trim()) return `Add an email or phone number for ${who}`;
  if (contact.email.trim() && !isEmail(contact.email)) return `${who}'s email doesn't look right`;
  if (contact.phone.trim() && !isPhone(contact.phone)) return `${who}'s phone number doesn't look right`;
  return null;
}

/** Why the event can't be saved, or null when it's fine */
export function eventError(draft: EventDraft): string | null {
  const title = draft.title.trim();
  if (!title) return "Enter an event title";
  if (title.length > MAX_EVENT_TITLE) return `Keep the title under ${MAX_EVENT_TITLE} characters`;
  if (!draft.description.trim()) return "Enter an event description";
  if (draft.description.length > MAX_EVENT_DESCRIPTION) return `Keep the description under ${MAX_EVENT_DESCRIPTION} characters`;
  for (const [i, c] of draft.contacts.entries()) {
    const problem = contactError(c, i + 1);
    if (problem) return problem;
  }
  return null;
}

/** The draft with spaces trimmed */
export const cleanDraft = (draft: EventDraft): EventDraft => ({
  title: draft.title.trim(),
  description: draft.description.trim(),
  contacts: draft.contacts.map((c) => ({ ...c, name: c.name.trim(), role: c.role.trim(), email: c.email.trim(), phone: c.phone.trim() })),
});

export const blankContact = (): EventContact => ({ id: `c-${crypto.randomUUID().slice(0, 8)}`, name: "", role: "", email: "", phone: "" });

/** First lines of a description, for the list */
export function excerpt(text: string, max = 180) {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max - 1).trimEnd()}…` : flat;
}
