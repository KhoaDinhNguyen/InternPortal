import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { subscribe } from "../../lib/live";
import { paymentsApi } from "../../lib/paymentsApi";
import { titlesApi } from "../../lib/titlesApi";
import { useTitles } from "../titles/hooks";
import type { MemberProfile, MyTeam, TitleMember } from "../titles/types";

const EMPTY: MyTeam = { title: null, department: "", chatId: null, members: [] };

/**
 * The team shown on the Organization/Team page, plus the title's group chat id.
 * - No `titleId`: everyone who shares the signed-in user's title.
 * - With a `titleId` (admins, from the title picker): everyone with that title.
 */
export function useTeam(titleId?: string) {
  const key = titleId ?? "";
  // Remembers which title the data is for, so switching titles shows "Loading…" until it arrives
  const [loaded, setLoaded] = useState<{ key: string; team: MyTeam } | null>(null);

  useEffect(() => {
    let active = true;
    const load = () =>
      (titleId ? titlesApi.getTeam(titleId) : titlesApi.getMyTeam()).then(({ data }) => {
        if (active) setLoaded({ key, team: data });
      });

    load();
    // Picks up a renamed title
    const unsubscribe = subscribe(["titles", "profiles"], load);
    return () => {
      active = false;
      unsubscribe();
    };
  }, [titleId, key]);

  const current = loaded?.key === key ? loaded.team : null;
  return { team: current ?? EMPTY, loading: !current };
}

/** The admin accounts, listed for everyone on the Organization/Team page */
export function useAdmins() {
  const [admins, setAdmins] = useState<TitleMember[] | null>(null);

  useEffect(() => {
    let active = true;
    titlesApi.listAdmins().then(({ data }) => {
      if (active) setAdmins(data);
    });
    return () => {
      active = false;
    };
  }, []);

  return { admins: admins ?? [], loading: !admins };
}

/** One member's profile for the profile dialog; `userId` null = nothing open */
export function useMemberProfile(userId: string | null) {
  const [loaded, setLoaded] = useState<{ id: string; profile: MemberProfile | null; error: string } | null>(null);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    titlesApi.getMemberProfile(userId).then(({ data, error }) => {
      if (active) setLoaded({ id: userId, profile: data, error: error?.message ?? "" });
    });
    return () => {
      active = false;
    };
  }, [userId]);

  const current = userId && loaded?.id === userId ? loaded : null;
  return { profile: current?.profile ?? null, error: current?.error ?? "", loading: !!userId && !current };
}

/** How long a revealed account number stays on screen before it's masked again */
export const REVEAL_SECONDS = 60;

/**
 * Admins: shows one member's full bank account number on request ("Reveal"), masks it again
 * with "Hide" or after REVEAL_SECONDS. Every reveal is logged by the API.
 */
export function useAccountNumberReveal(userId: string) {
  const [revealed, setRevealed] = useState<{ userId: string; accountNumber: string } | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Only for the member it was revealed for (the dialog can switch members)
  const accountNumber = revealed?.userId === userId ? revealed.accountNumber : null;

  useEffect(() => {
    if (!accountNumber) return;
    const timer = setTimeout(() => setRevealed(null), REVEAL_SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [accountNumber]);

  async function reveal() {
    setLoading(true);
    setError("");
    const { data, error: failed } = await paymentsApi.revealAccountNumber(userId);
    setLoading(false);

    if (failed || !data) return setError(failed?.message ?? "Couldn't reveal the account number");
    setRevealed({ userId, accountNumber: data });
  }

  return { accountNumber, reveal, hide: () => setRevealed(null), loading, error };
}

/**
 * Admins' title picker on the Organization/Team page. The chosen title is kept in
 * `?title=` (so it survives a reload); until one is chosen, it's the first title.
 * `enabled` false (everyone but admins): no picker, `titleId` stays undefined.
 */
export function useTitlePicker(enabled: boolean) {
  const { titles, loading } = useTitles();
  const [params, setParams] = useSearchParams();
  const picked = params.get("title");
  const titleId = enabled ? (titles.find((t) => t.id === picked) ?? titles[0])?.id : undefined;

  function pick(id: string) {
    setParams({ title: id }, { replace: true });
  }

  return { titles, titleId, pick, loading: enabled && loading };
}
