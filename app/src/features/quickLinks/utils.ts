import type { QuickLinkErrors } from "./types";

/** Adds `https://` when the user typed a bare domain such as `github.com` */
export function normalizeUrl(url: string) {
  const trimmed = url.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

/** True for an http(s) address with a real-looking host ("github.com", not "github") */
export function isValidUrl(url: string) {
  try {
    const { protocol, hostname } = new URL(normalizeUrl(url));
    return (protocol === "http:" || protocol === "https:") && (hostname.includes(".") || hostname === "localhost");
  } catch {
    return false;
  }
}

/** Both fields are required, and the URL has to be a web address; empty when the link can be added */
export function validateQuickLink(label: string, url: string): QuickLinkErrors {
  const errors: QuickLinkErrors = {};
  if (!label.trim()) errors.label = "Short name is required";
  if (!url.trim()) errors.url = "URL is required";
  else if (!isValidUrl(url)) errors.url = "Enter a web address, e.g. https://github.com";
  return errors;
}

/** A copy of `list` with the item at `from` moved to index `to` */
export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list;

  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}
