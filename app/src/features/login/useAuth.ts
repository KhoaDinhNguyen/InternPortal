import { createContext, useContext } from "react";
import type { User } from "../../lib/supabase.types";

export interface AuthState {
  user: User | null;
  loading: boolean;
  /** Reloads the signed-in user's account (after a photo, first-login or profile change) */
  reload: () => Promise<void>;
  /** True while the page was opened from a password-reset email link */
  recovering: boolean;
}

export const AuthContext = createContext<AuthState>({ user: null, loading: true, reload: async () => {}, recovering: false });

/** Current signed-in user; re-renders on every sign-in / sign-out */
export const useAuth = () => useContext(AuthContext);
