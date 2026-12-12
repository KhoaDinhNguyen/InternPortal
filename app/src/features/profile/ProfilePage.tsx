import PageHeader from "@components/PageHeader";
import { cn } from "@lib/cn";
import type { User } from "../../lib/supabase.types";
import { narrowPageClass, primaryButtonClass } from "@styles/ui";
import { useMyForms } from "../forms/hooks";
import { needsCompleting } from "../forms/utils";
import { useAuth } from "../login/useAuth";
import BackgroundTab from "./components/BackgroundTab";
import BasicInfoTab from "./components/BasicInfoTab";
import FormsSection from "./components/FormsSection";
import PaymentTab from "./components/PaymentTab";
import ProfileCard from "./components/ProfileCard";
import ProfileSectionNav from "./components/ProfileSectionNav";
import SectionHeading from "./components/SectionHeading";
import SecuritySection from "./components/SecuritySection";
import { useProfileForm, useProfileSection } from "./hooks";
import type { ProfileErrorKey, ProfileTab } from "./types";
import { ERROR_TAB, PROFILE_TABS, isProfileTab, sectionsFor } from "./utils";

export default function ProfilePage() {
  const { user } = useAuth();

  // ProtectedRoute guarantees a user; this only narrows the type
  return user ? <ProfileForm user={user} /> : null;
}

/**
 * Profile page, laid out like a settings page:
 * - A summary banner on top
 * - The section list on the left (a dropdown on phones), the open section on the right
 * - Basic info, Background and Payment share one draft and one save button (one approval
 *   request for non-admins); Forms is read only; Security saves the password on its own
 */
function ProfileForm({ user }: { user: User }) {
  const { section, setSection } = useProfileSection(user);
  const { draft, update, errors, saving, isEditing, needsApproval, submit, setSectionOpen } = useProfileForm(user, setSection);
  const { forms, loading: formsLoading } = useMyForms();

  const sections = sectionsFor(user.role);
  const current = sections.find((s) => s.id === section) ?? sections[0];
  const withErrors = (Object.keys(errors) as ProfileErrorKey[])
    .filter((k) => errors[k])
    .map((k) => ERROR_TAB[k])
    .filter((t): t is ProfileTab => t !== null);
  const toComplete = forms.filter((f) => needsCompleting(f.status)).length;

  const title = !isEditing ? "Complete Your Profile" : "Your Profile";
  const subtitle = !isEditing
    ? "Welcome! Tell us a bit about yourself before continuing."
    : needsApproval
      ? "Changes to your details go to an admin for approval. Password changes apply straight away."
      : "Update your information below.";

  return (
    <div className={narrowPageClass}>
      <PageHeader title={title} description={subtitle} />
      <ProfileCard user={user} draft={draft} />

      <div className="flex flex-col items-start gap-5 md:flex-row">
        <div className="w-full shrink-0 md:sticky md:top-20 md:w-52">
          <ProfileSectionNav sections={sections} active={section} onChange={setSection} withErrors={withErrors} counts={{ forms: toComplete }} />
        </div>

        <div className="w-full min-w-0 flex-1">
          {/* Stays mounted (only hidden) on Forms / Security so unsaved edits and open entries survive a switch */}
          <form
            onSubmit={submit}
            noValidate
            hidden={!isProfileTab(section)}
            aria-label={current.label}
            className="overflow-hidden rounded-card border bg-surface">
            {PROFILE_TABS.map((t) => (
              <div key={t.id} hidden={t.id !== section} className="p-5 sm:p-7">
                <SectionHeading title={t.label} description={sections.find((s) => s.id === t.id)?.description ?? ""} />
                {t.id === "basic" && <BasicInfoTab draft={draft} update={update} errors={errors} />}
                {t.id === "background" && <BackgroundTab draft={draft} update={update} errors={errors} onSectionOpen={setSectionOpen} />}
                {t.id === "payment" && <PaymentTab payment={draft.payment} update={update} errors={errors} />}
              </div>
            ))}

            <div className="flex flex-col gap-3 border-t bg-hover/50 px-5 py-4 sm:flex-row sm:items-center sm:px-7">
              <p className="flex-1 text-xs text-muted">
                {errors.form ? <span className="text-danger">{errors.form}</span> : "Saves your changes in Basic info, Background and Payment together."}
              </p>

              <button type="submit" disabled={saving} className={cn(primaryButtonClass, "px-6 py-2.5 font-bold")}>
                {saving ? "Saving…" : needsApproval ? "Submit for approval" : isEditing ? "Save changes" : "Save & continue to portal"}
              </button>
            </div>
          </form>

          {section === "forms" && <FormsSection forms={forms} loading={formsLoading} description={current.description} />}
          {section === "security" && <SecuritySection email={user.email} description={current.description} />}
        </div>
      </div>
    </div>
  );
}
