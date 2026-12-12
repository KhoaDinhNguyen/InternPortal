import type { Profile, UserRole } from "../features/login/types";

export interface User {
  id: string;
  email: string;
  role: UserRole | null;
  profile: Profile | null;
  /** Admin-chosen title (the key that groups users); null for admins and until assigned */
  titleId: string | null;
  /** Optional free-text extra information next to the title, set by an admin ("" when not set) */
  department: string;
  /** Set by an admin: this user may add meetings on the Schedule page (admins always can) */
  canScheduleEvents?: boolean;
  /** Set by an admin: this user may post announcements and choose who sees them (admins always can) */
  canPostAnnouncements?: boolean;
  /**
   * The account still has the temporary password an admin gave it. Interns and NorthStar
   * members must choose their own on first login (see `needsOnboarding`); cleared once they do.
   */
  mustChangePassword?: boolean;
  /**
   * Optional profile photo (a small square JPEG data: URL in the mock; a storage URL once
   * there is a backend). Set by the user, saved straight away without admin approval.
   */
  avatarUrl?: string;
}

export interface Session {
  access_token: string;
  token_type: "bearer";
  expires_in: number;
  user: User;
}

export interface AuthError {
  message: string;
  status: number;
}

export type AuthChangeEvent = "SIGNED_IN" | "SIGNED_OUT" | "USER_UPDATED";

export type AuthListener = (event: AuthChangeEvent, session: Session | null) => void;
