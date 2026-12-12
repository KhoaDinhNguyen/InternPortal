import type { UserRole } from "../login/types";

/** Hours targets and internship dates an admin sets per intern / NorthStar member on Hours Log Configuration */
export interface InternRequirements {
  /** Approved hours the intern must log each week */
  weeklyHours: number;
  /** Approved hours the intern must log over the whole internship */
  internshipHours: number;
  /** First day of the internship (`YYYY-MM-DD`); null until an admin sets it */
  startDate: string | null;
  /** Last day of the internship (`YYYY-MM-DD`); null until an admin sets it */
  endDate: string | null;
}

/** The days hours can be logged for; an unset side is open-ended */
export type InternshipPeriod = Pick<InternRequirements, "startDate" | "endDate">;

/** Fields to set on every selected intern; omitted fields stay as they are */
export type InternRequirementsPatch = Partial<InternRequirements>;

/** One row on the Hours Log Configuration page (an intern, Intern Leader or NorthStar member) */
export interface InternConfig extends InternRequirements {
  id: string;
  email: string;
  role: UserRole;
  /** Empty until the intern completes their profile */
  name: string;
  /** Name of the admin-chosen title, "" when none */
  title: string;
  department: string;
  /** Read only: reserved hours the person can still use (earned over their weekly requirement) */
  reservedHours: number;
}
