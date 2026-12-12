import { cn } from "@lib/cn";
import { inputClass, labelClass, primaryButtonClass } from "@styles/ui";
import { usePasswordChange } from "../hooks";
import PasswordFields from "./PasswordFields";
import SectionHeading from "./SectionHeading";

/**
 * Security: the sign-in email (read only; an admin changes it) and a new password,
 * typed twice. A password change applies straight away, without admin approval.
 */
export default function SecuritySection({ email, description }: { email: string; description: string }) {
  const { draft, update, errors, saving, submit } = usePasswordChange();

  return (
    <div className="overflow-hidden rounded-card border bg-surface">
      <div className="p-5 sm:p-7">
        <SectionHeading title="Security" description={description} />

        <label htmlFor="security-email" className={labelClass}>
          Email
        </label>
        <input
          id="security-email"
          type="email"
          value={email}
          disabled
          aria-describedby="security-email-hint"
          className={cn(inputClass, "w-full cursor-not-allowed bg-hover text-muted")}
        />
        <p id="security-email-hint" className="mt-1 text-xs text-subtle">
          You sign in with this email. Ask an administrator if it needs to change.
        </p>
      </div>

      <form onSubmit={submit} noValidate aria-labelledby="security-password-heading" className="border-t">
        <div className="p-5 sm:p-7">
          <h3 id="security-password-heading" className="mb-4 text-sm font-bold">
            Update password
          </h3>
          <PasswordFields idPrefix="security" draft={draft} errors={errors} onChange={update} />
        </div>

        <div className="flex flex-col gap-3 border-t bg-hover/50 px-5 py-4 sm:flex-row sm:items-center sm:px-7">
          <p className="flex-1 text-xs text-muted">
            {errors.form ? <span className="text-danger">{errors.form}</span> : "Takes effect straight away; no approval needed."}
          </p>
          <button type="submit" disabled={saving} className={cn(primaryButtonClass, "px-6 py-2.5 font-bold")}>
            {saving ? "Updating…" : "Update password"}
          </button>
        </div>
      </form>
    </div>
  );
}
