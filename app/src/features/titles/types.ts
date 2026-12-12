import type { UserRole } from "../login/types";
import type { Certificate, Education, Job, PaymentInfo } from "../profile/types";

/**
 * An admin-managed title such as "Intern-2027". It is the main key that groups
 * users: everyone with the same title shares a team page and a group chat.
 */
export interface Title {
  id: string;
  name: string;
  createdAt: string;
}

/** Title plus how many (non-admin) accounts hold it, for the Admin page */
export interface TitleWithCount extends Title {
  memberCount: number;
}

/** The group chat created for a title; its members are everyone with that title */
export interface GroupChat {
  id: string;
  titleId: string;
  createdAt: string;
}

/** Someone who shares the signed-in user's title */
export interface TitleMember {
  id: string;
  /** Profile name, or the email until the profile is completed */
  name: string;
  email: string;
  role: UserRole;
  department: string;
  hasProfile: boolean;
  isMe: boolean;
  /** Their profile photo, if they've added one */
  avatarUrl?: string;
}

/** The signed-in user's title group: the members and the group chat */
export interface MyTeam {
  title: Title | null;
  department: string;
  chatId: string | null;
  members: TitleMember[];
}

/**
 * What teammates (and admins) can see of someone's profile on the Organization/Team page.
 * Payment details are only included for admins.
 */
export interface MemberProfile extends TitleMember {
  preferredName: string;
  phone: string;
  titleName: string;
  skills: string[];
  languages: string[];
  education: Education[];
  certificates: Certificate[];
  jobs: Job[];
  /** How they get paid (Zelle or bank account): sent to admins only, never to teammates */
  payment?: PaymentInfo;
}

/** Someone in the top-bar search: every activated account except your own */
export interface DirectoryPerson {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  titleId: string | null;
  /** "" for admins and accounts without a title */
  titleName: string;
  /** Admins can open anyone's profile with a title; everyone else only their own team's */
  canViewProfile: boolean;
}

/** A group chat as Direct Messages needs it */
export interface MyGroupChat {
  id: string;
  name: string;
  createdAt: string;
  members: { id: string; name: string }[];
}
