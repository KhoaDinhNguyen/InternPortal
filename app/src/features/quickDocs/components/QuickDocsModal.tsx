import { GripVertical, Trash2 } from "lucide-react";
import DocTypeBadge from "@components/badges/DocTypeBadge";
import Modal from "@components/Modal";
import CloseIcon from "@icons/CloseIcon";
import { cn } from "@lib/cn";
import { formPanelClass, iconButtonClass, inputClass, labelClass, primaryButtonClass } from "@styles/ui";
import { useQuickDocsEditor } from "../hooks";
import { DOC_TYPES } from "../mockData";
import type { Doc } from "../types";

interface QuickDocsModalProps {
  docs: Doc[];
  /** Called with the new list on Confirm */
  onConfirm: (docs: Doc[]) => void;
  onClose: () => void;
}

/**
 * "Update quick docs" dialog, the same as the quick links one:
 * - Add a document at the top (short name and URL are required; the type is optional);
 *   it goes to the top of the list
 * - Drag a row by its handle (or focus the handle and use ↑ / ↓) to change its position
 * - Remove a document with its bin button
 * Nothing changes on the dashboard until Confirm; Cancel throws the edits away.
 */
export default function QuickDocsModal({ docs, onConfirm, onClose }: QuickDocsModalProps) {
  const editor = useQuickDocsEditor(docs);
  const { draft, errors } = editor;

  function submitNew(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (editor.add()) document.getElementById("quick-doc-label")?.focus();
  }

  return (
    <Modal onClose={onClose} widthClass="max-w-xl" label="Update quick docs">
      <div className="flex items-start justify-between gap-3 border-b px-6 py-4">
        <div>
          <h2 className="font-bold">Update quick docs</h2>
          <p className="mt-0.5 text-caption text-muted">Add, remove and reorder the documents in Quick Docs.</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className={iconButtonClass}>
          <CloseIcon size={12} />
        </button>
      </div>

      <div className="flex flex-col gap-4 px-6 py-5">
        {/* Add a document */}
        <form onSubmit={submitNew} noValidate aria-label="Add a document" className={formPanelClass}>
          <div className="grid gap-3 sm:grid-cols-[2fr_3fr]">
            <div>
              <label htmlFor="quick-doc-label" className={labelClass}>
                Short name <span className="text-danger">*</span>
              </label>
              <input
                id="quick-doc-label"
                value={editor.label}
                onChange={(e) => editor.changeLabel(e.target.value)}
                placeholder="Onboarding guide"
                maxLength={60}
                aria-invalid={!!errors.label}
                aria-describedby={errors.label ? "quick-doc-label-error" : undefined}
                className={cn(inputClass, "w-full")}
              />
              {errors.label && (
                <p id="quick-doc-label-error" className="mt-1 text-xs text-danger">
                  {errors.label}
                </p>
              )}
            </div>
            <div>
              <label htmlFor="quick-doc-url" className={labelClass}>
                URL <span className="text-danger">*</span>
              </label>
              <input
                id="quick-doc-url"
                type="url"
                inputMode="url"
                value={editor.url}
                onChange={(e) => editor.changeUrl(e.target.value)}
                placeholder="https://docs.google.com/…"
                aria-invalid={!!errors.url}
                aria-describedby={errors.url ? "quick-doc-url-error" : undefined}
                className={cn(inputClass, "w-full")}
              />
              {errors.url && (
                <p id="quick-doc-url-error" className="mt-1 text-xs text-danger">
                  {errors.url}
                </p>
              )}
            </div>
          </div>
          <div className="mt-3 flex items-end justify-between gap-3">
            <div>
              <label htmlFor="quick-doc-type" className={labelClass}>
                Type
              </label>
              <select
                id="quick-doc-type"
                value={editor.type}
                onChange={(e) => editor.setType(e.target.value)}
                className={cn(inputClass, "py-1.5")}>
                {DOC_TYPES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </div>
            <button type="submit" className={primaryButtonClass}>
              Add
            </button>
          </div>
        </form>

        {/* The list, in widget order */}
        {draft.length === 0 ? (
          <p className="rounded-card border border-dashed py-6 text-center text-sm text-muted">No documents. Add one above.</p>
        ) : (
          <ul aria-label="Quick docs, in order" className="flex flex-col gap-1.5">
            {draft.map((doc, index) => (
              <li
                key={doc.id}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.effectAllowed = "move";
                  // Firefox only starts a drag when some data is set
                  e.dataTransfer.setData("text/plain", String(doc.id));
                  editor.setDragging(doc.id);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  editor.dragOver(doc.id);
                }}
                onDrop={(e) => e.preventDefault()}
                onDragEnd={() => editor.setDragging(null)}
                className={cn(
                  "flex items-center gap-2 border bg-surface py-2 pr-2 pl-1 transition-colors",
                  editor.dragging === doc.id ? "border-dashed border-primary bg-primary-light opacity-60" : "hover:bg-hover",
                )}>
                <button
                  type="button"
                  aria-label={`Move ${doc.title}, position ${index + 1} of ${draft.length}. Use the up and down arrow keys.`}
                  title="Drag to reorder"
                  onKeyDown={(e) => {
                    if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
                    e.preventDefault();
                    editor.move(doc.id, index + (e.key === "ArrowUp" ? -1 : 1));
                  }}
                  className="flex size-8 shrink-0 cursor-grab items-center justify-center rounded-md text-subtle hover:text-primary active:cursor-grabbing">
                  <GripVertical size={16} aria-hidden="true" />
                </button>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">{doc.title}</div>
                  <div className="truncate text-xs text-muted" title={doc.url}>
                    {doc.url}
                  </div>
                </div>
                <DocTypeBadge type={doc.type} />
                <button
                  type="button"
                  onClick={() => editor.remove(doc.id)}
                  aria-label={`Remove ${doc.title}`}
                  title={`Remove ${doc.title}`}
                  className="flex size-8 shrink-0 items-center justify-center rounded-md text-muted hover:bg-red-50 hover:text-danger">
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex items-center gap-3 border-t bg-hover/50 px-6 py-4">
        <p className="flex-1 text-xs text-muted">
          {draft.length} {draft.length === 1 ? "document" : "documents"}
        </p>
        <button type="button" onClick={onClose} className="rounded-lg border px-4 py-2 text-sm font-semibold hover:bg-hover">
          Cancel
        </button>
        <button type="button" onClick={() => onConfirm(draft)} className={primaryButtonClass}>
          Confirm
        </button>
      </div>
    </Modal>
  );
}
