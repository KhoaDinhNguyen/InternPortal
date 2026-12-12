import { useCallback, useEffect, useState } from "react";
import { announcementsApi } from "../../lib/announcementsApi";
import { subscribe } from "../../lib/live";
import { titlesApi } from "../../lib/titlesApi";
import type { Announcement, AnnouncementStore, AudienceTeam, NewAnnouncement } from "./types";
import { audienceTeams } from "./utils";

/**
 * The announcements list (pinned notices first, then the announcements the user can see),
 * which ones are expanded, and whether the user may post.
 * Dismissing hides an announcement or a notice for good.
 */
export function useAnnouncements(notices: Announcement[] = [], onDismissNotice?: (id: number) => void): AnnouncementStore {
  const [posted, setPosted] = useState<Announcement[]>([]);
  const [canPost, setCanPost] = useState(false);
  const [dismissed, setDismissed] = useState<Set<number>>(new Set());
  const [openIds, setOpenIds] = useState<Set<number>>(new Set());

  const refresh = useCallback(() => {
    announcementsApi.listMyAnnouncements().then(({ data }) => {
      setPosted(data.announcements);
      setCanPost(data.canPost);
    });
  }, []);

  useEffect(() => {
    refresh();
    // A new announcement from someone else (possibly in another tab) shows up right away
    return subscribe("announcements", refresh);
  }, [refresh]);

  const anns = [...notices, ...posted.filter((a) => !dismissed.has(a.id))];

  /** Posts it to the people chosen and opens it; resolves to an error message, or null */
  async function pushAnn(input: NewAnnouncement): Promise<string | null> {
    const { data, error } = await announcementsApi.postAnnouncement(input);
    if (error || !data) return error?.message || "Could not post the announcement";
    setOpenIds((s) => new Set([...s, data.id]));
    return null;
  }

  /** Toggle the display of announcement's body */
  function toggleBody(id: number) {
    setOpenIds((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  /** Remove the announcement from the list */
  function deleteAnn(id: number) {
    if (notices.some((n) => n.id === id)) onDismissNotice?.(id);
    else {
      setDismissed((s) => new Set([...s, id]));
      void announcementsApi.dismissAnnouncement(id);
    }

    setOpenIds((s) => {
      const n = new Set(s);
      n.delete(id);
      return n;
    });
  }

  return { anns, openIds, canPost, refresh, pushAnn, toggleBody, deleteAnn };
}

/**
 * The new-announcement form: title, body, tag and who it's for. Ticking a team ticks
 * everyone on it. `post` resolves to an error message, or null once posted.
 */
export function usePostAnnouncements(post: (input: NewAnnouncement) => Promise<string | null>, onPosted: () => void) {
  const [composing, setComposing] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [tag, setTag] = useState("General");
  const [recipientIds, setRecipientIds] = useState<Set<string>>(new Set());
  const [error, setError] = useState("");
  const [posting, setPosting] = useState(false);

  function reset() {
    setTitle("");
    setBody("");
    setTag("General");
    setRecipientIds(new Set());
    setError("");
    setComposing(false);
  }

  /** Ticks (or unticks) several people at once: a whole team, or everyone */
  function setPeople(ids: string[], on: boolean) {
    setRecipientIds((s) => {
      const n = new Set(s);
      ids.forEach((id) => (on ? n.add(id) : n.delete(id)));
      return n;
    });
    setError("");
  }

  async function submit() {
    if (!title.trim()) return setError("Add a title");
    if (recipientIds.size === 0) return setError("Choose who should see it");

    setPosting(true);
    const failure = await post({ title, body, tag, recipientIds: [...recipientIds] });
    setPosting(false);
    if (failure) return setError(failure);
    reset();
    onPosted();
  }

  return {
    composing, setComposing,
    title, setTitle,
    body, setBody,
    tag, setTag,
    recipientIds,
    togglePerson: (id: string) => setPeople([id], !recipientIds.has(id)),
    setPeople,
    error,
    posting,
    submit,
    reset,
  };
}

export type PostAnnouncementForm = ReturnType<typeof usePostAnnouncements>;

/** Everyone the user can send an announcement to, grouped by team; null while loading */
export function useAudienceTeams() {
  const [teams, setTeams] = useState<AudienceTeam[] | null>(null);

  useEffect(() => {
    let live = true;
    titlesApi.listPeople().then(({ data }) => {
      if (live) setTeams(audienceTeams(data));
    });
    return () => {
      live = false;
    };
  }, []);

  return teams;
}
