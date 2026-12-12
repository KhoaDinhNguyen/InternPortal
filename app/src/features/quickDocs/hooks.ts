import { useEffect, useState } from "react";
import { subscribe } from "../../lib/live";
import { personalApi } from "../../lib/personalApi";
import { moveItem, normalizeUrl, validateQuickLink } from "../quickLinks/utils";
import { DOC_TYPES } from "./mockData";
import type { Doc, DocErrors, DocStore } from "./types";

/**
 * `useDocs` controls the Quick Docs list, saved in Supabase (`signedIn`: false while signed out):
 * - `docs`: the documents, in order
 * - `replaceDocs()`: save the list confirmed in the Update quick docs dialog
 */
export function useDocs(signedIn: boolean): DocStore {
  const [docs, setDocs] = useState<Doc[]>([]);

  useEffect(() => {
    if (!signedIn) return;
    const load = () => personalApi.listQuickDocs().then(({ data, error }) => !error && setDocs(data));
    void load();
    return subscribe("quickDocs", () => void load());
  }, [signedIn]);

  function replaceDocs(next: Doc[]) {
    setDocs(next);
    void personalApi.replaceQuickDocs(next);
  }

  return { docs, replaceDocs };
}

/**
 * `useQuickDocsEditor` is the Update quick docs dialog's working copy (works like the quick
 * links dialog). Nothing changes in the widget until Confirm:
 * - `add()`: checks the short name and URL (both required) and puts the document at the top,
 *   stamped with today's date
 * - `remove()`, `move()`: delete a document, or move it to another position
 * - `dragging` / `dragOver()`: drag and drop; the list reorders as the dragged row passes others
 */
export function useQuickDocsEditor(initial: Doc[]) {
  const [draft, setDraft] = useState<Doc[]>(initial);
  const [label, setLabel] = useState("");
  const [url, setUrl] = useState("");
  const [type, setType] = useState(DOC_TYPES[0]);
  const [errors, setErrors] = useState<DocErrors>({});
  const [dragging, setDragging] = useState<number | null>(null);

  function add() {
    const found = validateQuickLink(label, url);
    setErrors(found);
    if (Object.keys(found).length > 0) return false;

    const updatedAt = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" });
    // Ids only need to be unique within the list
    const id = Math.max(Date.now(), ...draft.map((d) => d.id + 1));
    setDraft((list) => [{ id, title: label.trim(), url: normalizeUrl(url), updatedAt, type }, ...list]);
    setLabel("");
    setUrl("");
    setType(DOC_TYPES[0]);
    return true;
  }

  function remove(id: number) {
    setDraft((list) => list.filter((d) => d.id !== id));
  }

  /** Moves the document to `to` (an index); used by both dragging and the arrow keys */
  function move(id: number, to: number) {
    setDraft((list) => moveItem(list, list.findIndex((d) => d.id === id), to));
  }

  /** The dragged row is over the row with `overId`: take its place */
  function dragOver(overId: number) {
    if (dragging === null || dragging === overId) return;
    setDraft((list) => moveItem(list, list.findIndex((d) => d.id === dragging), list.findIndex((d) => d.id === overId)));
  }

  function changeLabel(value: string) {
    setLabel(value);
    setErrors((e) => ({ ...e, label: "" }));
  }

  function changeUrl(value: string) {
    setUrl(value);
    setErrors((e) => ({ ...e, url: "" }));
  }

  return { draft, label, url, type, setType, errors, changeLabel, changeUrl, add, remove, move, dragging, setDragging, dragOver };
}
