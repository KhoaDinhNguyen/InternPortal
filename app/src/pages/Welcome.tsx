import { useState } from "react";
import { Navigate } from "react-router";
import CenteredCardLayout from "@components/CenteredCardLayout";
import { useAuth } from "../features/login/useAuth";
import OnboardingForm from "../features/profile/components/OnboardingForm";
import { needsOnboarding } from "../features/profile/utils";
import { authApi } from "../lib/authApi";

/**
 * First-login setup (interns, Intern Leaders, NorthStar): basic info and a new password.
 * ProtectedRoute sends them here until it is done; anyone else goes to the dashboard.
 */
export default function WelcomePage() {
  const { user } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  if (!user) return null;
  if (!needsOnboarding(user)) return <Navigate to="/" replace />;

  async function signOut() {
    setSigningOut(true);
    await authApi.signOut();
  }

  return (
    <CenteredCardLayout
      title="Welcome to Lalaforever Portal"
      subtitle="Set up your account before you get started."
      widthClass="max-w-140"
      bottom={
        <p className="mt-4 text-center text-caption text-muted">
          Signed in as <strong className="text-ink">{user.email}</strong> ·{" "}
          <button type="button" onClick={signOut} disabled={signingOut} className="font-semibold text-primary hover:underline">
            {signingOut ? "Signing out…" : "Sign out"}
          </button>
        </p>
      }>
      <OnboardingForm user={user} />
    </CenteredCardLayout>
  );
}
