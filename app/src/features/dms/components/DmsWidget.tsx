import { useEffect } from "react";
import { useMessageComposer } from "../hooks/useMessageComposer";
import { useHoverMessageId } from "../hooks/useHoverMessageId";
import Card from "@components/Card";
import CardHeader from "@components/CardHeader";

import { useAutoScrollBottom } from "../hooks/useAutoScrollBottom";

import ThreadPanel from "./ThreadPanel";

import ConversationList from "./ConversationList";
import FriendButtons from "../../friends/components/FriendButtons";
import type { DmUser, DmConversation, DmMessage, SendOptions } from "../types";

interface DmsWidgetProps {
  fullscreen: boolean;
  /** The signed-in account id */
  authId: string;
  sortedConvos: DmConversation[];
  activeId: string | null;
  active: DmConversation | null;
  totalUnread: number;
  otherUser: (c: DmConversation) => DmUser;
  convoName: (c: DmConversation) => string;
  openConvo: (id: string) => void;
  /** Opens (or starts) the one-to-one chat with a person */
  openDirectWith: (user: DmUser) => void;
  /** Text, photos and / or a voice message */
  sendMessage: (text: string, opts?: SendOptions) => DmMessage | null;
  toggleReaction: (convoId: string, msgId: string, emoji: string) => void;
  togglePin: (convoId: string) => void;
  toggleMute: (convoId: string) => void;
}

export default function DmsWidget(props: DmsWidgetProps) {
  const {
    authId,
    activeId,
    otherUser,
    convoName,
    openConvo,
    openDirectWith,
    sendMessage,
    sortedConvos,
    toggleReaction,
    active,
    totalUnread,
    togglePin,
    toggleMute,
    fullscreen,
  } = props;

  const { draft, setDraft, replyTo, inputRef, startReply, cancelReply, send, attachments, addImages, addFiles, setVoiceMessage, removeAttachment, attachError } =
    useMessageComposer(sendMessage, activeId);

  const { hoveredMsgId, handlersFor } = useHoverMessageId();

  const bottomRef = useAutoScrollBottom(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeId, active?.messages.length]);

  if (!fullscreen) {
    return (
      <Card>
        <CardHeader title="Direct Messages" count={totalUnread > 0 ? totalUnread : undefined} />
        <ConversationList
          authId={authId}
          activeId={activeId}
          conversations={sortedConvos}
          convoName={convoName}
          fullscreen={fullscreen}
          onSelect={openConvo}
          otherUser={otherUser}
        />
      </Card>
    );
  }

  // Full page: no outer border; the conversation list and the open chat are split by a single line, with no gap.
  // Side by side from md up; stacked (list first) on phones.
  return (
    <div className="flex h-full min-h-120 flex-col bg-surface md:flex-row">
      <section
        aria-label="Conversations"
        className="flex max-h-80 shrink-0 flex-col border-b border-divider md:max-h-none md:w-76 md:border-r md:border-b-0">
        {/* Add friend + friend invitations sit at the top of the list (same height as the chat's header) */}
        <div className="flex min-h-16 shrink-0 items-center border-b border-divider px-4 py-3">
          <FriendButtons onFriendAdded={(w) => openDirectWith({ id: w.id, displayName: w.name })} />
        </div>
        <ConversationList
          authId={authId}
          activeId={activeId}
          conversations={sortedConvos}
          convoName={convoName}
          fullscreen={fullscreen}
          onSelect={openConvo}
          otherUser={otherUser}
        />
      </section>

      <section aria-label={active ? `Chat with ${convoName(active)}` : "Chat"} className="flex min-h-120 min-w-0 flex-1 flex-col md:min-h-0">
        <ThreadPanel
          authId={authId}
          active={active}
          name={active ? convoName(active) : ""}
          otherUser={active?.type === "direct" ? otherUser(active) : null}
          onToggleMute={() => active && toggleMute(active.id)}
          onTogglePin={() => active && togglePin(active.id)}
          hoveredId={hoveredMsgId}
          handlersFor={handlersFor}
          onToggleReaction={(msgId: string, emoji: string) => active && toggleReaction(active.id, msgId, emoji)}
          onReply={startReply}
          bottomRef={bottomRef}
          draft={draft}
          onDraftChange={(text: string) => {
            setDraft(text);
          }}
          onSend={send}
          replyTo={replyTo}
          onCancelReply={cancelReply}
          inputRef={inputRef}
          attachments={attachments}
          onAddImages={addImages}
          onAddFiles={addFiles}
          onVoiceMessage={setVoiceMessage}
          onRemoveAttachment={removeAttachment}
          attachError={attachError}
        />
      </section>
    </div>
  );
}
