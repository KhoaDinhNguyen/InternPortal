import { Link } from "react-router";
import CenteredCardLayout from "@components/CenteredCardLayout";
import { cn } from "@lib/cn";
import { primaryButtonClass } from "@styles/ui";
import { useForgotPassword } from "../features/login/hooks";
import { TextField } from "../features/profile/components/FormFields";

/** "Forgot password?": emails a link to /reset-password */
export default function ForgotPasswordPage() {
  const { email, setEmail, error, sent, sending, submit } = useForgotPassword();

  return (
    <CenteredCardLayout
      title="Reset your password"
      subtitle="We'll email you a link to choose a new one."
      bottom={
        <p className="mt-4 text-center text-caption text-muted">
          <Link to="/login" className="font-semibold text-primary hover:underline">
            Back to sign in
          </Link>
        </p>
      }>
      {sent ? (
        <p role="status" className="text-sm">
          If that email has an account, we've sent a link to reset the password. Check your inbox.
        </p>
      ) : (
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          <TextField
            id="forgot-email"
            label="Email"
            type="email"
            autoComplete="username"
            value={email}
            onChange={setEmail}
            placeholder="you@portal.com"
            error={error}
          />
          <button type="submit" disabled={sending} className={cn(primaryButtonClass, "w-full py-2.5")}>
            {sending ? "Sending…" : "Send reset link"}
          </button>
        </form>
      )}
    </CenteredCardLayout>
  );
}
