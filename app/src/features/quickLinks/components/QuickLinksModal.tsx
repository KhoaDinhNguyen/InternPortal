import { GripVertical, Trash2 } from "lucide-react";
import Modal from "@components/Modal";
import CloseIcon from "@icons/CloseIcon";
import { cn } from "@lib/cn";
import { formPanelClass, iconButtonClass, inputClass, labelClass, primaryButtonClass } from "@styles/ui";
import { useQuickLinksEditor } from "../hooks";
import type { QuickLink } from "../types";

interface QuickLinksModalProps {
  links: QuickLink[];
  /** Called with the new list on Confirm */
  onConfirm: (links: QuickLink[]) => void;
  onClose: () => void;
}

/**
 * "Update quick links" dialog:
 * - Add a link at the top (short name and URL are both required); it goes to the top of the list
 * - Drag a row by its handle (or focus the handle and use ↑ / ↓) to change its position
 * - Remove a link with its bin button
 * Nothing changes on the dashboard until Confirm; Cancel throws the edits away.
 */
export default function QuickLinksModal({ links, onConfirm, onClose }: QuickLinksModalProps) {
  const editor = useQuickLinksEditor(links);
  const { draft, errors } = editor;

  function submitNew(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (editor.add()) document.getElementById("quick-link-label")?.focus();
  }

  return (
    <Modal onClose={onClose} widthClass="max-w-xl" label="Update quick links">
      <div className="flex items-start justify-between gap-3 border-b px-6 py-4">
        <div>
          <h2 className="font-bold">Update quick links</h2>
          <p className="mt-0.5 text-caption text-muted">Add, remove and reorder the shortcuts above your dashboard.</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className={iconButtonClass}>
          <CloseIcon size={12} />
        </button>
      </div>

      <div className="flex flex-col gap-4 px-6 py-5">
        {/* Add a link */}
        <form onSubmit={submitNew} noValidate aria-label="Add a quick link" className={formPanelClass}>
          <div className="grid gap-3 sm:grid-cols-[2fr_3fr_auto] sm:items-start">
            <div>
              <label htmlFor="quick-link-label" className={labelClass}>
                Short name <span className="text-danger">*</span>
              </label>
              <input
                id="quick-link-label"
                value={editor.label}
                onChange={(e) => editor.changeLabel(e.target.value)}
                placeholder="GitHub"
                maxLength={30}
                aria-invalid={!!errors.label}
                aria-describedby={errors.label ? "quick-link-label-error" : undefined}
                className={cn(inputClass, "w-full")}
              />
              {errors.label && (
                <p id="quick-link-label-error" className="mt-1 text-xs text-danger">
                  {errors.label}
                </p>
              )}
            </div>
            <div>
              <label htmlFor="quick-link-url" className={labelClass}>
                URL <span className="text-danger">*</span>
              </label>
              <input
                id="quick-link-url"
                type="url"
                inputMode="url"
                value={editor.url}
                onChange={(e) => editor.changeUrl(e.target.value)}
                placeholder="https://github.com"
                aria-invalid={!!errors.url}
                aria-describedby={errors.url ? "quick-link-url-error" : undefined}
                className={cn(inputClass, "w-full")}
              />
              {errors.url && (
                <p id="quick-link-url-error" className="mt-1 text-xs text-danger">
                  {errors.url}
                </p>
              )}
            </div>
            <button type="submit" className={cn(primaryButtonClass, "sm:mt-6.5")}>
              Add
            </button>
          </div>
        </form>

        {/* The list, in nav-bar order */}
        {draft.length === 0 ? (
          <p className="rounded-card border border-dashed py-6 text-center text-sm text-muted">No quick links. Add one above.</p>
        ) : (
          <ul aria-label="Quick links, in order" className="flex flex-col gap-1.5">
            {draft.map((link, index) => (
              <li
                key={link.id}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.effectAllowed = "move";
                  // Firefox only starts a drag when some data is set
                  e.dataTransfer.setData("text/plain", link.id);
                  editor.setDragging(link.id);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  editor.dragOver(link.id);
                }}
                onDrop={(e) => e.preventDefault()}
                onDragEnd={() => editor.setDragging(null)}
                className={cn(
                  "flex items-center gap-2 border bg-surface py-2 pr-2 pl-1 transition-colors",
                  editor.dragging === link.id ? "border-dashed border-primary bg-primary-light opacity-60" : "hover:bg-hover",
                )}>
                <button
                  type="button"
                  aria-label={`Move ${link.label}, position ${index + 1} of ${draft.length}. Use the up and down arrow keys.`}
                  title="Drag to reorder"
                  onKeyDown={(e) => {
                    if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
                    e.preventDefault();
                    editor.move(link.id, index + (e.key === "ArrowUp" ? -1 : 1));
                  }}
                  className="flex size-8 shrink-0 cursor-grab items-center justify-center rounded-md text-subtle hover:text-primary active:cursor-grabbing">
                  <GripVertical size={16} aria-hidden="true" />
                </button>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">{link.label}</div>
                  <div className="truncate text-xs text-muted" title={link.url}>
                    {link.url}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => editor.remove(link.id)}
                  aria-label={`Remove ${link.label}`}
                  title={`Remove ${link.label}`}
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
          {draft.length} {draft.length === 1 ? "link" : "links"}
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
