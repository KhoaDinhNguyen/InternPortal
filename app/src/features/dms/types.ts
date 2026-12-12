export interface DmUser {
  id: string
  displayName: string
  isOnline?: boolean
  lastSeenAt?: string
}

export type MessageStatus = "sending" | "sent" | "delivered" | "read" | "failed"
type MessageContentType = "text" | "system"

export interface MessageReaction {
  emoji: string
  userIds: string[]
  count: number
}

export type AttachmentKind = "image" | "audio" | "file"

/** A photo, a file (PDF, document, …) or a voice message sent with (or instead of) the text */
export interface DmAttachment {
  id: string
  kind: AttachmentKind
  /** A data: URL in the mock; a storage URL once there is a backend */
  url: string
  /** File name for photos and files ("voice-message.webm" for recordings) */
  name: string
  /** Voice messages: length in whole seconds */
  durationSec?: number
  /** Files: size in bytes, shown next to the name */
  size?: number
}

/** What a send carries besides the text */
export interface SendOptions {
  replyToMessageId?: string
  attachments?: DmAttachment[]
}

export interface DmMessage {
  id: string
  senderId: string
  /** The sender's name as the chat shows it (filled in by the API) */
  senderName?: string
  contentType: MessageContentType
  text?: string
  attachments?: DmAttachment[]
  replyToMessageId?: string
  reactions?: MessageReaction[]
  status: MessageStatus
  createdAt: string
  isEdited?: boolean
  isDeleted?: boolean
}

export type ConversationType = "direct" | "group"

export interface DmConversation {
  id: string
  type: ConversationType
  title?: string
  participants: DmUser[]
  messages: DmMessage[]
  unreadCount: number
  isPinned?: boolean
  isMuted?: boolean
  updatedAt: string
}