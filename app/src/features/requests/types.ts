import type { FormSnapshot } from "../forms/types";
import type { HourLog } from "../hoursLog/types";
import type { Profile } from "../login/types";

export type RequestStatus = "pending" | "approved" | "rejected";
export type ReviewDecision = Exclude<RequestStatus, "pending">;

/** What the user is asking an admin to approve */
export type RequestType = "profile" | "hours" | "form";

/** Fields every request has, whatever its type */
interface BaseRequest {
  id: string;
  type: RequestType;
  userId: string;
  userEmail: string;
  userName: string;
  submittedAt: string;
  status: RequestStatus;
  reviewedAt?: string;
  adminNote?: string;
}

/** A change to an existing profile; approving it applies `newProfile` */
export interface ProfileUpdateRequest extends BaseRequest {
  type: "profile";
  oldProfile: Profile;
  newProfile: Profile;
}

/** Hours an intern logged; they count toward the requirements once approved */
export interface HoursLogRequest extends BaseRequest {
  type: "hours";
  log: HourLog;
}

/** A submitted award form; `form` keeps the exact wording that was signed */
export interface AwardFormRequest extends BaseRequest {
  type: "form";
  form: FormSnapshot;
}

export type PortalRequest = ProfileUpdateRequest | HoursLogRequest | AwardFormRequest;

/**
 * Profile-review outcomes, ticket alerts (new, claimed, assigned, unclaimed, resolved), the
 * one rolling notice that tells admins which interns have hour logs waiting, award forms
 * sent and submitted, company-wide events, meetings scheduled (or cancelled) on the Schedule page,
 * and a change to the user's own payment details
 */
export type NotificationKind =
  | ReviewDecision
  | "ticket"
  | "ticketClaimed"
  | "ticketAssigned"
  | "ticketUnclaimed"
  | "ticketResolved"
  | "hoursPending"
  | "formSubmitted"
  | "formAssigned"
  | "event"
  | "meeting"
  | "eventCancelled"
  | "paymentChanged";

export interface UserNotification {
  /** Numeric so it can be shown through the existing Announcement widget */
  id: number;
  userId: string;
  kind: NotificationKind;
  title: string;
  body: string;
  createdAt: string;
  /** Button for this notice only (e.g. "Recomplete" on a rejected award form); overrides the kind's usual one */
  link?: { label: string; to: string };
}
