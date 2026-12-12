import { useState } from "react";
import { Link, useNavigate } from "react-router";
import CenteredCardLayout from "@components/CenteredCardLayout";
import SkeletonRows from "@components/Skeleton";
import { useToast } from "@components/toast/toastContext";
import { cn } from "@lib/cn";
import { primaryButtonClass } from "@styles/ui";
import { useAuth } from "../features/login/useAuth";
import PasswordFields from "../features/profile/components/PasswordFields";
import type { PasswordDraft, PasswordErrors } from "../features/profile/types";
import { passwordErrors } from "../features/profile/utils";
import { authApi } from "../lib/authApi";

/** The link in a password-reset email lands here, signed in for this one purpose */
export default function ResetPasswordPage() {
  const { user, loading, reload } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [draft, setDraft] = useState<PasswordDraft>({ password: "", confirmPassword: "" });
  const [errors, setErrors] = useState<PasswordErrors>({});
  const [saving, setSaving] = useState(false);

  function update(key: keyof PasswordDraft, value: string) {
    setDraft((d) => ({ ...d, [key]: value }));
    setErrors((e) => ({ ...e, [key]: "", form: "" }));
  }

  async function submit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const found = passwordErrors(draft);
    if (Object.keys(found).length > 0) return setErrors(found);

    setSaving(true);
    const { error } = await authApi.changePassword(draft.password);
    if (!error) await reload();
    setSaving(false);
    if (error) return setErrors(error.field === "password" ? { password: error.message } : { form: error.message });

    toast("Password updated");
    navigate("/", { replace: true });
  }

  return (
    <CenteredCardLayout title="Choose a new password" subtitle="Use at least 8 characters with a letter and a number." widthClass="max-w-140">
      {loading ? (
        <SkeletonRows rows={2} label="Checking your link" />
      ) : !user ? (
        <p className="text-sm">
          This link has expired or was already used.{" "}
          <Link to="/forgot-password" className="font-semibold text-primary hover:underline">
            Send a new one
          </Link>
          .
        </p>
      ) : (
        <form onSubmit={submit} noValidate className="flex flex-col gap-5">
          <PasswordFields idPrefix="reset" draft={draft} errors={errors} onChange={update} />
          {errors.form && (
            <p role="alert" className="text-caption text-danger">
              {errors.form}
            </p>
          )}
          <button type="submit" disabled={saving} className={cn(primaryButtonClass, "w-full py-2.5 font-bold")}>
            {saving ? "Saving…" : "Save password"}
          </button>
        </form>
      )}
    </CenteredCardLayout>
  );
}
