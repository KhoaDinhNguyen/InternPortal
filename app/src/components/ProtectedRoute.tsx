import SkeletonRows from "./Skeleton";
import { Navigate, Outlet, useLocation, useOutletContext } from "react-router";
import { useAuth } from "../features/login/useAuth";
import type { UserRole } from "../features/login/types";
import { needsOnboarding } from "../features/profile/utils";

interface ProtectedRouteProps {
  redirectTo?: string;
  /** Roles allowed through; omit to allow any signed-in user */
  allow?: UserRole[];
}

export default function ProtectedRoute({ redirectTo = "/login", allow }: ProtectedRouteProps) {
  const { user, loading } = useAuth();
  const location = useLocation();
  // Pass the parent's outlet context through when this guard sits inside a layout
  const context = useOutletContext();

  if (loading)
    return (
      <div className="mx-auto w-full max-w-250 p-8">
        <SkeletonRows rows={4} label="Loading Lalaforever Portal" />
      </div>
    );
  if (!user) return <Navigate to={redirectTo} replace state={{ from: location }} />;
  // First login: nothing else is reachable until setup is done. Interns and NorthStar members
  // set their basic info and a new password on /welcome; an admin without a profile fills in /profile.
  if (needsOnboarding(user)) {
    if (location.pathname !== "/welcome") return <Navigate to="/welcome" replace />;
  } else if (!user.profile && location.pathname !== "/profile") return <Navigate to="/profile" replace />;
  if (allow && !(user.role && allow.includes(user.role))) return <Navigate to="/" replace />;

  return <Outlet context={context} />;
}
