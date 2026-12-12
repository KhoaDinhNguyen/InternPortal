import { useState } from "react";
import MailIcon from "@icons/MailIcon";
import UserPlusIcon from "@icons/UserPlusIcon";
import { cn } from "@lib/cn";
import { iconButtonClass } from "@styles/ui";
import { useAuth } from "../../login/useAuth";
import { useFriends } from "../hooks";
import type { FriendInvitation, Worker } from "../types";
import AddFriendModal from "./AddFriendModal";
import FriendInvitesModal from "./FriendInvitesModal";

interface FriendButtonsProps {
  /** Called after accepting an invitation, to open a chat with the new friend */
  onFriendAdded?: (worker: Worker) => void;
}

/**
 * Top of Direct Messages:
 * - "+ Add friend" (plus sign, icon and text) opens the search / invite dialog
 * - Icon-only invitations button with a red dot while invitations are waiting
 */
export default function FriendButtons({ onFriendAdded }: FriendButtonsProps) {
  const { user } = useAuth();
  const { workers, incoming, connection, send, respond } = useFriends(user?.id ?? "");
  const [open, setOpen] = useState<"add" | "invites" | null>(null);

  const firstName = user?.profile?.preferredName || user?.profile?.name.split(" ")[0] || "…";
  const waiting = incoming.length;

  async function answer(invitation: FriendInvitation, accept: boolean) {
    const result = await respond(invitation.id, accept);
    if (typeof result === "string") return result;

    if (accept) {
      setOpen(null);
      onFriendAdded?.(invitation.from);
    }
    return null;
  }

  return (
    <>
      {/* Add friend on the left, the invitations button on the right */}
      <div className="flex w-full items-center justify-between gap-1.5">
        <button
          type="button"
          onClick={() => setOpen("add")}
          className="flex items-center gap-1 whitespace-nowrap rounded-md bg-primary px-2.5 py-1 text-xs font-semibold text-white transition-colors hover:bg-primary-dark">
          <span aria-hidden="true" className="text-sm leading-none">
            +
          </span>
          <UserPlusIcon size={14} />
          Add friend
        </button>

        <button
          type="button"
          onClick={() => setOpen("invites")}
          aria-label={waiting ? `Friend invitations, ${waiting} waiting` : "Friend invitations"}
          title="Friend invitations"
          className={cn(iconButtonClass, "relative size-7")}>
          <MailIcon size={14} />
          {waiting > 0 && (
            <span aria-hidden="true" className="absolute -top-1 -right-1 size-2.5 rounded-full bg-red-500 ring-2 ring-surface" />
          )}
        </button>
      </div>

      {open === "add" && (
        <AddFriendModal
          workers={workers}
          connection={connection}
          onSend={send}
          onClose={() => setOpen(null)}
          myFirstName={firstName}
        />
      )}
      {open === "invites" && <FriendInvitesModal invitations={incoming} onRespond={answer} onClose={() => setOpen(null)} />}
    </>
  );
}
