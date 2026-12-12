import { cn } from "@lib/cn";
import { primaryButtonClass } from "@styles/ui";
import type { User } from "../../../lib/supabase.types";
import { useOnboarding } from "../hooks";
import { TextField } from "./FormFields";
import PasswordFields from "./PasswordFields";

/**
 * First-login setup card: who you are (full name, optional preferred name, phone)
 * and a password of your own in place of the one the admin gave you.
 * Background and payment can be added later from the profile page.
 */
export default function OnboardingForm({ user }: { user: User }) {
  const { draft, update, errors, saving, submit } = useOnboarding(user);

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-6">
      <fieldset className="flex flex-col gap-4.5">
        <legend className="mb-3 text-sm font-bold">About you</legend>
        <TextField
          id="welcome-name"
          label="Full name"
          required
          autoComplete="name"
          value={draft.name}
          onChange={(v) => update("name", v)}
          placeholder="Jordan Lee"
          error={errors.name}
        />
        <TextField
          id="welcome-preferred"
          label="Preferred name"
          optional
          autoComplete="nickname"
          value={draft.preferredName}
          onChange={(v) => update("preferredName", v)}
          placeholder="Jordan"
        />
        <TextField
          id="welcome-phone"
          label="Phone number"
          required
          type="tel"
          autoComplete="tel"
          value={draft.phone}
          onChange={(v) => update("phone", v)}
          placeholder="555-123-4567"
          error={errors.phone}
        />
      </fieldset>

      {/* Hidden once the new password is saved (only the info is left to save) */}
      {user.mustChangePassword && (
        <div className="border-t pt-5">
          <fieldset aria-describedby="welcome-password-why">
            <legend className="text-sm font-bold">Choose a new password</legend>
            <p id="welcome-password-why" className="mt-1 mb-3 text-caption text-muted">
              Replace the temporary password you were given with one only you know.
            </p>
            <PasswordFields idPrefix="welcome" draft={draft} errors={errors} onChange={update} />
          </fieldset>
        </div>
      )}

      {errors.form && (
        <p role="alert" className="text-caption text-danger">
          {errors.form}
        </p>
      )}

      <button type="submit" disabled={saving} className={cn(primaryButtonClass, "w-full py-2.5 font-bold")}>
        {saving ? "Saving…" : "Save & continue to portal"}
      </button>
    </form>
  );
}
