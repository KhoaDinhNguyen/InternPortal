import type { User } from "../../lib/supabase.types"
import type { Certificate, Education, Job, PaymentInfo, PaymentInput } from "../profile/types";

/** `intern_leader` is an intern who can also assign tickets to other interns */
export type UserRole = "admin" | "northstar" | "intern" | "intern_leader";

/**
 * What users fill in themselves. Title and department are set by an admin on the
 * account (see `User.titleId` / `User.department`), not here.
 * The background and payment fields are optional: profiles saved before they
 * existed don't have them.
 */
export interface Profile {
  name: string;
  preferredName: string;
  phone: string;
  skills?: string[];
  languages?: string[];
  education?: Education[];
  certificates?: Certificate[];
  jobs?: Job[];
  payment?: PaymentInfo;
}

/** A profile as a save sends it: the payment may carry a newly typed bank account number */
export type ProfileInput = Omit<Profile, "payment"> & { payment?: PaymentInput };

export interface MockUser extends User {
  password: string;
}

/** The sign-in form's fields */
export type LoginField = "email" | "password";

/** Result of a sign-in attempt: which field the message belongs to (null = no error) */
export interface LoginState {
  field: LoginField | null;
  message: string;
}

/** A demo account offered as a chip on the sign-in page (development builds only) */
export interface DemoAccount {
  label: string;
  email: string;
  password: string;
}
