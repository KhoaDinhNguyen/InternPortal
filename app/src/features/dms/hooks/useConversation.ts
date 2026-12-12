import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { dmsApi } from "../../../lib/dmsApi";
import { subscribe } from "../../../lib/live";
import type { DmConversation, DmUser, SendOptions } from "../types";

import { appendMessage, buildMessage, hasContent, updateMessageStatus, toggleMessageReaction } from "../utils/dmMessage";
import { updateConversationById, sortConversations, getOtherUser, getConvoDisplayName, mergeConversationList } from "../utils/dmConversation";

/**
 * The signed-in user's chats (direct and their title's group chat), loaded from Supabase and
 * kept live: a new message anywhere reloads the list. Actions update the screen first and
 * then save; a failed send shows the message as "failed".
 * - `authId`: the signed-in account id (null while signed out)
 */
export function useDmConversations(authId: string | null) {
  const [convos, setConvos] = useState<DmConversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  // Read inside the loader without reloading whenever the open chat changes
  const activeRef = useRef<string | null>(null);
  useEffect(() => {
    activeRef.current = activeId;
  }, [activeId]);

  /** Puts a freshly loaded list on screen, keeping what's only here so far */
  const apply = useCallback((data: DmConversation[]) => {
    const open = activeRef.current;
    // New messages in the open chat are read as they arrive
    const openConvo = open ? data.find((c) => c.id === open) : undefined;
    if (openConvo && openConvo.unreadCount > 0) void dmsApi.markRead(openConvo.id);

    setConvos((current) => {
      const next = data.map((c) => (c.id === open ? { ...c, unreadCount: 0 } : c));
      // Keep a just-started chat (no messages yet) and messages still being sent
      const started = current.filter((c) => !next.some((n) => n.id === c.id) && c.id === open);
      return [...started, ...next].map((c) => {
        const mine = current.find((o) => o.id === c.id);
        const sending = mine?.messages.filter((m) => (m.status === "sending" || m.status === "failed") && !c.messages.some((x) => x.id === m.id)) ?? [];
        return sending.length ? { ...c, messages: [...c.messages, ...sending] } : c;
      });
    });
    // Open the most recent chat the first time
    setActiveId((id) => id ?? sortConversations(data)[0]?.id ?? null);
  }, []);

  useEffect(() => {
    if (!authId) return;
    const load = () =>
      dmsApi.listConversations().then(({ data, error }) => {
        setLoading(false);
        if (!error) apply(data);
      });
    void load();
    return subscribe(["messages", "conversations", "profiles", "titles"], () => void load());
  }, [authId, apply]);

  const active = useMemo(() => convos.find((c) => c.id === activeId) ?? null, [convos, activeId]);
  const totalUnread = useMemo(() => convos.reduce((sum, c) => sum + (c.isMuted ? 0 : c.unreadCount), 0), [convos]);
  const sortedConvos = useMemo(() => sortConversations(convos), [convos]);

  const me = authId ?? "";
  const otherUser = useCallback((c: DmConversation): DmUser => getOtherUser(c, me), [me]);
  const convoName = useCallback((c: DmConversation): string => getConvoDisplayName(c, me), [me]);

  // Opening a chat and clearing its unread count are the same user action
  const openConvo = useCallback((id: string) => {
    setActiveId(id);
    setConvos((cs) => cs.map((c) => (c.id === id ? { ...c, unreadCount: 0 } : c)));
    void dmsApi.markRead(id);
  }, []);

  // Opens the one-to-one chat with `user`, starting it on the server if there isn't one yet
  // (Organization's "Message" buttons, search, and accepting a friend invitation)
  const openDirectWith = useCallback(
    async (user: DmUser) => {
      const existing = convos.find((c) => c.type === "direct" && c.participants.some((p) => p.id === user.id));
      if (existing) return openConvo(existing.id);

      const { data: id } = await dmsApi.openDirect(user.id);
      if (!id) return;
      const { data: started } = await dmsApi.getConversation(id);
      if (started) setConvos((cs) => mergeConversationList(cs, [started]));
      setActiveId(id);
    },
    [convos, openConvo],
  );

  // Kept for callers that add conversations from elsewhere
  const mergeConversations = useCallback((incoming: DmConversation[]) => {
    setConvos((cs) => mergeConversationList(cs, incoming));
  }, []);

  // Text, photos and / or a voice message: shown straight away as "sending", then saved
  const sendMessage = useCallback(
    (text: string, opts?: SendOptions) => {
      if (!hasContent(text, opts) || !activeId || !authId) return null;

      const convoId = activeId;
      const newMsg = { ...buildMessage(authId, text, opts), id: crypto.randomUUID() };
      setConvos((cs) => updateConversationById(cs, convoId, (c) => appendMessage(c, newMsg)));

      void dmsApi.sendMessage(convoId, newMsg.id, text, opts).then(({ error }) => {
        setConvos((cs) => updateConversationById(cs, convoId, (c) => updateMessageStatus(c, newMsg.id, error ? "failed" : "delivered")));
      });
      return newMsg;
    },
    [activeId, authId],
  );

  const toggleReaction = useCallback(
    (convoId: string, msgId: string, emoji: string) => {
      if (!authId) return;
      const message = convos.find((c) => c.id === convoId)?.messages.find((m) => m.id === msgId);
      const on = !message?.reactions?.some((r) => r.emoji === emoji && r.userIds.includes(authId));
      setConvos((cs) => updateConversationById(cs, convoId, (c) => toggleMessageReaction(c, msgId, emoji, authId)));
      void dmsApi.setReaction(msgId, emoji, on);
    },
    [authId, convos],
  );

  const togglePin = useCallback(
    (convoId: string) => {
      const isPinned = !convos.find((c) => c.id === convoId)?.isPinned;
      setConvos((cs) => updateConversationById(cs, convoId, (c) => ({ ...c, isPinned })));
      void dmsApi.saveSettings(convoId, { isPinned });
    },
    [convos],
  );

  const toggleMute = useCallback(
    (convoId: string) => {
      const isMuted = !convos.find((c) => c.id === convoId)?.isMuted;
      setConvos((cs) => updateConversationById(cs, convoId, (c) => ({ ...c, isMuted })));
      void dmsApi.saveSettings(convoId, { isMuted });
    },
    [convos],
  );

  return {
    // state
    authId: me,
    loading,
    sortedConvos,
    activeId,
    active,
    totalUnread,
    // helper
    otherUser,
    convoName,
    // actions
    openConvo,
    openDirectWith,
    mergeConversations,
    sendMessage,
    toggleReaction,
    togglePin,
    toggleMute,
  };
}
