import { useState } from "react";
import { cn } from "@lib/cn";
import { inputClass, labelClass, primaryButtonClass } from "@styles/ui";
import type { AssignableUser } from "../hooks";
import { MAX_PRIORITY_DESCRIPTION, MAX_PRIORITY_TITLE } from "../mockData";
import type { InternalPage, PriorityTask, PriorityTaskInput } from "../types";
import { isWebUrl } from "../utils";

type LinkKind = "none" | "internal" | "external";

interface PriorityTaskFormProps {
  users: AssignableUser[];
  /** Portal pages (and award forms) the link can point to */
  pages: InternalPage[];
  /** Editing this task; omitted to create a new one */
  task?: PriorityTask;
  /** Resolves to an error message, or null when saved */
  onSave: (input: PriorityTaskInput) => Promise<string | null>;
  onCancel?: () => void;
}

const FIELD = cn(inputClass, "w-full text-caption");

/**
 * Create / edit a priority task: priority title and user are required; the
 * description and a link (portal page, or an outside URL such as a Google Form) are optional,
 * and the admin can let the user close the task themselves.
 */
export default function PriorityTaskForm({ users, pages, task, onSave, onCancel }: PriorityTaskFormProps) {
  const [title, setTitle] = useState(task?.title ?? "");
  const [userId, setUserId] = useState(task?.userId ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const [linkKind, setLinkKind] = useState<LinkKind>(task?.link?.kind ?? "none");
  const [internalPath, setInternalPath] = useState(task?.link?.kind === "internal" ? task.link.target : "");
  const [url, setUrl] = useState(task?.link?.kind === "external" ? task.link.target : "");
  const [userCanClose, setUserCanClose] = useState(!!task?.userCanClose);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const idPrefix = task ? `edit-${task.id}` : "new-priority";

  async function save(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!title.trim()) return setError("Enter a priority title");
    if (!userId) return setError("Choose who the task is for");
    if (linkKind === "internal" && !internalPath) return setError("Choose the page to link to");
    if (linkKind === "external" && !isWebUrl(url)) return setError("Enter a full web address starting with https://");

    setSaving(true);
    const failure = await onSave({
      title,
      userId,
      description,
      link: linkKind === "none" ? undefined : { kind: linkKind, target: linkKind === "internal" ? internalPath : url.trim() },
      userCanClose,
    });
    setSaving(false);

    if (failure) return setError(failure);
    setError("");
    if (!task) {
      setTitle("");
      setUserId("");
      setDescription("");
      setLinkKind("none");
      setInternalPath("");
      setUrl("");
      setUserCanClose(false);
    }
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={`${idPrefix}-title`} className={labelClass}>
            Priority title <span className="text-danger">*</span>
          </label>
          <input
            id={`${idPrefix}-title`}
            value={title}
            maxLength={MAX_PRIORITY_TITLE}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Complete your award form"
            className={FIELD}
          />
        </div>
        <div>
          <label htmlFor={`${idPrefix}-user`} className={labelClass}>
            User <span className="text-danger">*</span>
          </label>
          <select id={`${idPrefix}-user`} value={userId} onChange={(e) => setUserId(e.target.value)} className={FIELD}>
            <option value="">Choose a user…</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
                {u.name !== u.email ? ` (${u.email})` : ""}
                {u.title ? ` · ${u.title}` : ""}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label htmlFor={`${idPrefix}-description`} className={labelClass}>
          Priority description <span className="font-normal tracking-normal text-subtle">(optional)</span>
        </label>
        <textarea
          id={`${idPrefix}-description`}
          rows={3}
          maxLength={MAX_PRIORITY_DESCRIPTION}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="What the user needs to do, and by when"
          className={cn(FIELD, "resize-y")}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[12rem_1fr]">
        <div>
          <label htmlFor={`${idPrefix}-link-kind`} className={labelClass}>
            Link <span className="font-normal tracking-normal text-subtle">(optional)</span>
          </label>
          <select
            id={`${idPrefix}-link-kind`}
            value={linkKind}
            onChange={(e) => setLinkKind(e.target.value as LinkKind)}
            className={FIELD}>
            <option value="none">No link</option>
            <option value="internal">Page in the portal</option>
            <option value="external">Outside link</option>
          </select>
        </div>
        {linkKind === "internal" && (
          <div>
            <label htmlFor={`${idPrefix}-link-page`} className={labelClass}>
              Page
            </label>
            <select
              id={`${idPrefix}-link-page`}
              value={internalPath}
              onChange={(e) => setInternalPath(e.target.value)}
              className={FIELD}>
              <option value="">Choose a page…</option>
              {pages.map((p) => (
                <option key={p.path} value={p.path}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
        )}
        {linkKind === "external" && (
          <div>
            <label htmlFor={`${idPrefix}-link-url`} className={labelClass}>
              Web address
            </label>
            <input
              id={`${idPrefix}-link-url`}
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://forms.gle/…"
              className={FIELD}
            />
          </div>
        )}
      </div>

      <label className="flex items-center gap-2 text-caption font-semibold">
        <input type="checkbox" checked={userCanClose} onChange={(e) => setUserCanClose(e.target.checked)} className="size-4 cursor-pointer accent-primary" />
        Let the user close this task themselves
      </label>

      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" disabled={saving} className={cn(primaryButtonClass, "text-caption")}>
          {saving ? "Saving…" : task ? "Save changes" : "Create priority task"}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="rounded-lg border px-4 py-2 text-caption font-semibold hover:bg-hover">
            Cancel
          </button>
        )}
        {error && <p className="text-caption text-danger">{error}</p>}
      </div>
    </form>
  );
}
