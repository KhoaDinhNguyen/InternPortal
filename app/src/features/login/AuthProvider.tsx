import { useCallback, useEffect, useState, type ReactNode } from "react";
import type { User as AuthUser } from "@supabase/supabase-js";
import { loadPortalUser } from "../../lib/authApi";
import { forgetPeople } from "../../lib/directory";
import { closeLive } from "../../lib/live";
import type { User } from "../../lib/supabase.types";
import { supabaseClient } from "../../lib/supabaseClient";
import { AuthContext } from "./useAuth";

/** The only place that listens to Supabase Auth; everything else reads `useAuth()` */
export default function AuthProvider({ children }: { children: ReactNode }) {
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [recovering, setRecovering] = useState(false);

  const load = useCallback(async (next: AuthUser | null) => {
    setAuthUser(next);
    if (!next) {
      setUser(null);
      setLoading(false);
      return;
    }
    const { data } = await loadPortalUser(next);
    setUser(data);
    setLoading(false);
  }, []);

  useEffect(() => {
    // Fires INITIAL_SESSION straight away (restoring a saved session), then SIGNED_IN, SIGNED_OUT,
    // USER_UPDATED, TOKEN_REFRESHED and PASSWORD_RECOVERY while the app is open
    const { data } = supabaseClient.auth.onAuthStateChange((event, session) => {
      if (event === "TOKEN_REFRESHED") return; // same person, nothing to reload
      if (event === "PASSWORD_RECOVERY") setRecovering(true);
      if (event === "SIGNED_OUT") {
        setRecovering(false);
        forgetPeople();
        closeLive();
      }
      // Don't await other Supabase calls inside this callback (supabase-js can deadlock); run them right after
      setTimeout(() => void load(session?.user ?? null), 0);
    });
    return () => data.subscription.unsubscribe();
  }, [load]);

  // An admin approving a profile update or changing the role shows up without a reload
  useEffect(() => {
    if (!authUser) return;
    const channel = supabaseClient
      .channel(`my-profile-${authUser.id}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "profiles", filter: `id=eq.${authUser.id}` }, () => {
        forgetPeople();
        void load(authUser);
      })
      .subscribe();
    return () => {
      void supabaseClient.removeChannel(channel);
    };
  }, [authUser, load]);

  const reload = useCallback(async () => {
    forgetPeople();
    await load(authUser);
  }, [authUser, load]);

  return <AuthContext.Provider value={{ user, loading, reload, recovering }}>{children}</AuthContext.Provider>;
}
