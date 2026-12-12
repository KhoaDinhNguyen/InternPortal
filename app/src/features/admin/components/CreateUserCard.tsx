import { useToast } from "@components/toast/toastContext";
import { useState } from "react";
import { cn } from "@lib/cn";
import { inputClass, labelClass, primaryButtonClass, sectionCardClass } from "@styles/ui";
import type { AuthError } from "../../../lib/supabase.types";
import { ROLE_LABELS } from "../../login/mockData";
import type { User } from "../../../lib/supabase.types";
import type { UserRole } from "../../login/types";
import type { TitleWithCount } from "../../titles/types";
import type { NewAccount } from "../hooks";
import { accountWithEmail, emailTakenMessage, ROLE_CHOICES, roleFrom } from "../utils";

interface CreateUserCardProps {
  titles: TitleWithCount[];
  /** Existing accounts: an email already in this list can't be used again */
  users: User[];
  /** Resolves to the error, or null when the account was created */
  onCreate: (input: NewAccount) => Promise<AuthError | null>;
}

const FIELD = cn(inputClass, "w-full text-caption");

/**
 * Create New User card. Everyone but an admin needs a title (picked from the
 * admin-managed list) and optionally a department; the account joins that title's group
 * chat straight away. Interns can be made Intern Leaders with a checkbox.
 */
export default function CreateUserCard({ titles, users, onCreate }: CreateUserCardProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>("intern");
  const [leader, setLeader] = useState(false);
  const [titleId, setTitleId] = useState("");
  const [department, setDepartment] = useState("");
  const [error, setError] = useState("");
  const toast = useToast();
  const [creating, setCreating] = useState(false);

  const needsTitle = role !== "admin";
  // One email = one account = one role (the database and the Edge Function enforce it too)
  const taken = email.trim() ? accountWithEmail(users, email) : null;
  const takenMessage = taken ? emailTakenMessage(email, taken.role) : "";
  const shownError = error || takenMessage;

  async function create(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!email.trim()) return setError("Email is required");
    if (taken) return setError(takenMessage);
    if (!password.trim()) return setError("Password is required");
    if (needsTitle && !titleId) return setError("Choose a title");

    setCreating(true);
    const err = await onCreate({
      email: email.trim().toLowerCase(),
      password: password.trim(),
      role: roleFrom(role, leader),
      titleId: needsTitle ? titleId : null,
      department: needsTitle ? department.trim() : "",
    });
    setCreating(false);

    if (err) return setError(err.message);

    const groupName = titles.find((t) => t.id === titleId)?.name;
    toast(`${email.trim()} created${needsTitle && groupName ? `, added to the ${groupName} group chat` : ""}`);
    setEmail("");
    setPassword("");
    setLeader(false);
    setDepartment("");
    setError("");
  }

  const clearError = () => setError("");

  return (
    <div className={sectionCardClass}>
      <div className="border-b px-6 py-4">
        <h2 className="font-bold">Create New User</h2>
        <p className="mt-0.5 text-caption text-muted">
          Only admins can create accounts. Interns and NorthStar members get a title (and an optional department); the user can't
          change them.
        </p>
      </div>

      <form onSubmit={create} className="flex flex-col gap-3 px-6 py-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="new-email" className={labelClass}>
              Email
            </label>
            <input
              id="new-email"
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                clearError();
              }}
              placeholder="user@portal.com"
              aria-invalid={!!taken}
              aria-describedby={shownError ? "new-user-error" : undefined}
              className={FIELD}
            />
          </div>
          <div>
            <label htmlFor="new-password" className={labelClass}>
              Password
            </label>
            <input
              id="new-password"
              type="text"
              autoComplete="off"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                clearError();
              }}
              placeholder="temporary password"
              className={FIELD}
            />
          </div>
          <div>
            <label htmlFor="new-role" className={labelClass}>
              Role
            </label>
            <select
              id="new-role"
              value={role}
              onChange={(e) => {
                setRole(e.target.value as UserRole);
                clearError();
              }}
              className={FIELD}>
              {ROLE_CHOICES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {needsTitle && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="new-title" className={labelClass}>
                Title <span className="text-danger">*</span>
              </label>
              <select
                id="new-title"
                value={titleId}
                onChange={(e) => {
                  setTitleId(e.target.value);
                  clearError();
                }}
                className={FIELD}>
                <option value="">Choose a title…</option>
                {titles.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="new-department" className={labelClass}>
                Department <span className="font-normal tracking-normal text-subtle">(optional)</span>
              </label>
              <input
                id="new-department"
                value={department}
                onChange={(e) => {
                  setDepartment(e.target.value);
                  clearError();
                }}
                placeholder="e.g. Engineering"
                className={FIELD}
              />
            </div>
            {role === "intern" && (
              <label className="flex items-center gap-2 self-end pb-2 text-caption font-semibold">
                <input
                  type="checkbox"
                  checked={leader}
                  onChange={(e) => setLeader(e.target.checked)}
                  className="size-4 cursor-pointer accent-primary"
                />
                Make this intern an Intern Leader
              </label>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={creating || !!taken} className={cn(primaryButtonClass, "text-caption font-bold")}>
            {creating ? "Creating…" : "Create"}
          </button>
          {shownError && (
            <p id="new-user-error" role="alert" className="text-caption text-danger">
              {shownError}
            </p>
          )}
        </div>
      </form>
    </div>
  );
}
