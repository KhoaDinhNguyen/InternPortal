import { useEffect, useState } from "react";
import { subscribe } from "../../lib/live";
import { personalApi } from "../../lib/personalApi";
import type { QuickLink, QuickLinkErrors, QuickLinkStore } from "./types";
import { moveItem, normalizeUrl, validateQuickLink } from "./utils";

/**
 * `useQuickLinks` controls the quick links shown in the nav bar, saved in Supabase:
 * - `links`: the current shortcuts, in order
 * - `replaceLinks()`: save the list confirmed in the Update quick links dialog
 * - `signedIn`: false while signed out (nothing is loaded)
 */
export function useQuickLinks(signedIn: boolean): QuickLinkStore {
  const [links, setLinks] = useState<QuickLink[]>([]);

  useEffect(() => {
    if (!signedIn) return;
    const load = () => personalApi.listQuickLinks().then(({ data, error }) => !error && setLinks(data));
    void load();
    return subscribe("quickLinks", () => void load());
  }, [signedIn]);

  function replaceLinks(next: QuickLink[]) {
    setLinks(next);
    void personalApi.replaceQuickLinks(next);
  }

  return { links, replaceLinks };
}

/**
 * `useQuickLinksEditor` is the Update quick links dialog's working copy. Nothing changes
 * in the nav bar until Confirm:
 * - `add()`: checks the short name and URL (both required) and puts the link at the top
 * - `remove()`, `move()`: delete a link, or move it to another position
 * - `dragging` / `dragOver()`: drag and drop; the list reorders as the dragged row passes others
 */
export function useQuickLinksEditor(initial: QuickLink[]) {
  const [draft, setDraft] = useState<QuickLink[]>(initial);
  const [label, setLabel] = useState("");
  const [url, setUrl] = useState("");
  const [errors, setErrors] = useState<QuickLinkErrors>({});
  const [dragging, setDragging] = useState<string | null>(null);

  function add() {
    const found = validateQuickLink(label, url);
    setErrors(found);
    if (Object.keys(found).length > 0) return false;

    setDraft((list) => [{ id: crypto.randomUUID(), label: label.trim(), url: normalizeUrl(url) }, ...list]);
    setLabel("");
    setUrl("");
    return true;
  }

  function remove(id: string) {
    setDraft((list) => list.filter((l) => l.id !== id));
  }

  /** Moves the link to `to` (an index); used by both dragging and the arrow keys */
  function move(id: string, to: number) {
    setDraft((list) => moveItem(list, list.findIndex((l) => l.id === id), to));
  }

  /** The dragged row is over the row with `overId`: take its place */
  function dragOver(overId: string) {
    if (!dragging || dragging === overId) return;
    setDraft((list) => moveItem(list, list.findIndex((l) => l.id === dragging), list.findIndex((l) => l.id === overId)));
  }

  function changeLabel(value: string) {
    setLabel(value);
    setErrors((e) => ({ ...e, label: "" }));
  }

  function changeUrl(value: string) {
    setUrl(value);
    setErrors((e) => ({ ...e, url: "" }));
  }

  return { draft, label, url, errors, changeLabel, changeUrl, add, remove, move, dragging, setDragging, dragOver };
}
