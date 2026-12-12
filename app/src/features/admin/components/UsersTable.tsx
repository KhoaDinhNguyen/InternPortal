import EmptyState from "@components/EmptyState";
import SkeletonRows from "@components/Skeleton";
import { useState } from "react";
import Avatar from "@icons/Avatar";
import { cn } from "@lib/cn";
import { inputClass, sectionCardClass, tableHeadClass, toggleChipClass } from "@styles/ui";
import type { User } from "../../../lib/supabase.types";
import { ROLE_BADGE_CLASSES, ROLE_LABELS } from "../../login/mockData";
import type { UserRole } from "../../login/types";
import type { TitleWithCount } from "../../titles/types";
import type { AccountUpdate } from "../hooks";
import { EMPTY_USER_FILTERS, ROLE_CHOICES, filterUsers, pageOf, roleChoice, roleFrom, type UserFilters } from "../utils";

interface UsersTableProps {
  users: User[];
  myId: string | undefined;
  titles: TitleWithCount[];
  loading: boolean;
  error: string;
  onUpdate: (id: string, attrs: AccountUpdate) => Promise<boolean>;
}

const CELL = "px-5 py-3 align-top";
const SMALL_INPUT = "rounded-md border bg-surface px-2.5 py-1 text-xs outline-none focus:border-primary disabled:cursor-not-allowed disabled:bg-neutral-100";

/** Department cell: edits locally, saves on blur / Enter when it changed */
function DepartmentField({ user, disabled, onSave }: { user: User; disabled: boolean; onSave: (value: string) => void }) {
  const [draft, setDraft] = useState(user.department);
  const save = () => draft.trim() !== user.department && onSave(draft);

  return (
    <input
      aria-label={`Department for ${user.profile?.name ?? user.email}`}
      value={disabled ? "—" : draft}
      disabled={disabled}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      placeholder="Department (optional)"
      className={cn(SMALL_INPUT, "w-32")}
    />
  );
}

/**
 * All Users card:
 * - Filters: title (any of several), name and department text
 * - 5 users per page with Back / Next
 * - Per row: role (+ Intern Leader checkbox for interns, and "Can add meetings" for everyone
 *   but admins, who always can), title and department
 */
export default function UsersTable({ users, myId, titles, loading, error, onUpdate }: UsersTableProps) {
  const [filters, setFilters] = useState<UserFilters>(EMPTY_USER_FILTERS);
  const [page, setPage] = useState(0);

  const matching = filterUsers(users, filters);
  const view = pageOf(matching, page);
  const filtering = filters.titleIds.length > 0 || filters.name.trim() !== "" || filters.department.trim() !== "";

  /** Changing a filter goes back to the first page */
  function updateFilters(next: Partial<UserFilters>) {
    setFilters((f) => ({ ...f, ...next }));
    setPage(0);
  }

  function toggleTitle(id: string) {
    const ids = filters.titleIds.includes(id) ? filters.titleIds.filter((t) => t !== id) : [...filters.titleIds, id];
    updateFilters({ titleIds: ids });
  }

  return (
    <div className={sectionCardClass}>
      <div className="flex items-center justify-between border-b px-6 py-4">
        <h2 className="font-bold">All Users</h2>
        <span className="text-caption text-muted">
          {loading ? "" : filtering ? `${matching.length} of ${users.length} match` : `${users.length} total`}
        </span>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-2.5 border-b px-6 py-3.5">
        <div role="group" aria-label="Filter by title" className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs font-semibold text-muted">Title</span>
          {titles.map((t) => {
            const active = filters.titleIds.includes(t.id);
            return (
              <button
                key={t.id}
                type="button"
                aria-pressed={active}
                onClick={() => toggleTitle(t.id)}
                className={cn(toggleChipClass(active), "font-medium")}>
                {t.name}
              </button>
            );
          })}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="search"
            aria-label="Filter by name"
            value={filters.name}
            onChange={(e) => updateFilters({ name: e.target.value })}
            placeholder="Filter by name…"
            className={cn(inputClass, "text-caption sm:w-56")}
          />
          <input
            type="search"
            aria-label="Filter by department"
            value={filters.department}
            onChange={(e) => updateFilters({ department: e.target.value })}
            placeholder="Filter by department…"
            className={cn(inputClass, "text-caption sm:w-56")}
          />
          {filtering && (
            <button
              type="button"
              onClick={() => updateFilters(EMPTY_USER_FILTERS)}
              className="px-1 text-caption font-semibold text-muted hover:text-primary">
              Clear filters
            </button>
          )}
        </div>
      </div>

      {error && <p className="px-6 py-2.5 text-caption text-danger">{error}</p>}

      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr>
              {["User", "Role", "Title", "Department", "Profile"].map((h) => (
                <th key={h} className={tableHeadClass}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-divider text-xs">
            {view.items.length === 0 && (
              <tr>
                <td colSpan={5} className="p-0">
                  {loading ? (
                    <SkeletonRows rows={4} avatar label="Loading users" />
                  ) : (
                    <EmptyState icon="person" message={filtering ? "No users match these filters" : "No users yet"} />
                  )}
                </td>
              </tr>
            )}
            {view.items.map((u) => {
              const isMe = u.id === myId;
              const isAdminRow = u.role === "admin";
              const choice = roleChoice(u.role);
              const label = u.profile?.name ?? u.email;

              return (
                <tr key={u.id}>
                  <td className={CELL}>
                    <div className="flex items-center gap-2.5">
                      <Avatar name={label} size={30} />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold">
                          {u.profile?.name ?? "—"}
                          {isMe && <span className="text-xs font-normal text-muted"> (you)</span>}
                        </div>
                        <div className="text-caption text-muted">{u.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className={CELL}>
                    <div className="flex flex-col gap-1.5">
                      <select
                        aria-label={`Role for ${label}`}
                        value={choice}
                        disabled={isMe}
                        title={isMe ? "You can't change your own role" : undefined}
                        onChange={(e) => onUpdate(u.id, { role: e.target.value as UserRole })}
                        className={cn(
                          "rounded-md border px-2.5 py-1 font-semibold outline-none disabled:cursor-not-allowed",
                          u.role ? ROLE_BADGE_CLASSES[u.role] : "bg-surface text-neutral-500",
                        )}>
                        <option value="" disabled>
                          — assign —
                        </option>
                        {ROLE_CHOICES.map((r) => (
                          <option key={r} value={r}>
                            {ROLE_LABELS[r]}
                          </option>
                        ))}
                      </select>
                      {choice === "intern" && (
                        <label className="flex items-center gap-1.5 font-semibold">
                          <input
                            type="checkbox"
                            checked={u.role === "intern_leader"}
                            onChange={(e) => onUpdate(u.id, { role: roleFrom("intern", e.target.checked) })}
                            className="size-3.5 cursor-pointer accent-primary"
                          />
                          Intern Leader
                        </label>
                      )}
                      {u.role && !isAdminRow && (
                        <label className="flex items-center gap-1.5 font-semibold" title="Lets them add meetings on the Schedule page">
                          <input
                            type="checkbox"
                            checked={!!u.canScheduleEvents}
                            onChange={(e) => onUpdate(u.id, { canScheduleEvents: e.target.checked })}
                            className="size-3.5 cursor-pointer accent-primary"
                          />
                          Can add meetings
                        </label>
                      )}
                      {u.role && !isAdminRow && (
                        <label className="flex items-center gap-1.5 font-semibold" title="Lets them post announcements and choose who sees them">
                          <input
                            type="checkbox"
                            checked={!!u.canPostAnnouncements}
                            onChange={(e) => onUpdate(u.id, { canPostAnnouncements: e.target.checked })}
                            className="size-3.5 cursor-pointer accent-primary"
                          />
                          Can post announcements
                        </label>
                      )}
                    </div>
                  </td>
                  <td className={CELL}>
                    <select
                      aria-label={`Title for ${label}`}
                      value={isAdminRow ? "" : (u.titleId ?? "")}
                      disabled={isAdminRow}
                      onChange={(e) => onUpdate(u.id, { titleId: e.target.value || null })}
                      className={cn(SMALL_INPUT, !isAdminRow && !u.titleId && "border-red-200")}>
                      <option value="" disabled={!isAdminRow}>
                        {isAdminRow ? "—" : "Choose a title…"}
                      </option>
                      {titles.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className={CELL}>
                    <DepartmentField
                      key={`${u.id}-${u.department}`}
                      user={u}
                      disabled={isAdminRow}
                      onSave={(department) => onUpdate(u.id, { department })}
                    />
                  </td>
                  <td className={CELL}>
                    {u.profile ? <span className="font-semibold text-green-600">Complete</span> : <span className="text-subtle">Pending</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Paging */}
      <div className="flex items-center justify-between border-t px-6 py-3 text-caption">
        <span className="text-muted">
          {matching.length ? `Showing ${view.from}–${view.to} of ${matching.length}` : "Nothing to show"}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={view.page === 0}
            onClick={() => setPage(view.page - 1)}
            className="rounded-md border px-3 py-1 font-semibold text-primary disabled:text-slate-400">
            Back
          </button>
          <span className="text-muted">
            Page {view.page + 1} of {view.pages}
          </span>
          <button
            type="button"
            disabled={view.page >= view.pages - 1}
            onClick={() => setPage(view.page + 1)}
            className="rounded-md border px-3 py-1 font-semibold text-primary disabled:text-slate-400">
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
