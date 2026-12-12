import { useEffect, useState } from "react";
import { friendsApi } from "../../lib/friendsApi";
import { subscribe } from "../../lib/live";
import type { FriendInvitation, Worker } from "./types";
import { connectionWith } from "./utils";

/**
 * Friends for the signed-in user (`myId`):
 * - `workers`: the directory to search
 * - `incoming`: invitations from other people still waiting for an answer
 * - `send` / `respond`: invite someone, or accept / decline an invitation
 * Refreshes when invitations change, e.g. someone invites you from another tab.
 */
export function useFriends(myId: string) {
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [invitations, setInvitations] = useState<FriendInvitation[]>([]);

  useEffect(() => {
    const loadInvitations = () => friendsApi.listInvitations().then(({ data }) => setInvitations(data));

    friendsApi.listWorkers().then(({ data }) => setWorkers(data));
    loadInvitations();

    return subscribe("invitations", loadInvitations);
  }, []);

  const incoming = invitations.filter((i) => i.to.id === myId && i.status === "pending");
  const connection = (workerId: string) => connectionWith(workerId, myId, invitations);

  /** Resolves to an error message, or null once the invitation is sent */
  async function send(toId: string, message?: string): Promise<string | null> {
    const { data, error } = await friendsApi.sendInvitation(toId, message);
    if (error || !data) return error?.message ?? "Could not send the invitation";

    setInvitations((list) => (list.some((i) => i.id === data.id) ? list : [data, ...list]));
    return null;
  }

  /** Resolves to the answered invitation, or an error message */
  async function respond(id: string, accept: boolean): Promise<FriendInvitation | string> {
    const { data, error } = await friendsApi.respondToInvitation(id, accept);
    if (error || !data) return error?.message ?? "Could not answer the invitation";

    setInvitations((list) => list.map((i) => (i.id === id ? data : i)));
    return data;
  }

  return { workers, incoming, connection, send, respond };
}
