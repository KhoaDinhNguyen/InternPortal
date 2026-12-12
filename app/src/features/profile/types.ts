/** The parts of the profile that share one draft and one save (and, for non-admins, one approval request) */
export type ProfileTab = "basic" | "background" | "payment";

/** Every section in the profile page's side nav: the three profile parts, then Forms and Security */
export type ProfileSection = ProfileTab | "forms" | "security";

/**
 * A start / end pair from `<input type="month">` ("YYYY-MM").
 * An empty `end` means the entry is still ongoing ("Present").
 */
export interface Duration {
  start: string;
  end: string;
}

export interface Education extends Duration {
  id: string;
  school: string;
  degree: string;
}

export interface Certificate {
  id: string;
  title: string;
}

export interface Job extends Duration {
  id: string;
  title: string;
  company: string;
  duties: string;
}

export type PaymentMethod = "zelle" | "bank";
export type BankAccountType = "checking" | "savings";

export interface ZellePayment {
  method: "zelle";
  zelleTag: string;
  zellePhone: string;
}

/** Bank fields every save and read share; the account number itself is handled apart (see below) */
interface BankFields {
  method: "bank";
  bankName: string;
  accountHolder: string;
  routingNumber: string;
  accountType: BankAccountType;
}

/**
 * How the user gets paid, as the app reads it: Zelle (tag and / or phone) or a bank account.
 * The full account number is stored encrypted and never comes back here, only its last 4
 * digits; admins see the rest with "Reveal" (`paymentsApi.revealAccountNumber`, logged).
 */
export type PaymentInfo = ZellePayment | (BankFields & { accountLast4: string });

/**
 * What a save sends. A bank account carries `accountNumber` only when the user typed a new
 * one; without it the number already on file is kept.
 */
export type PaymentInput = ZellePayment | (BankFields & { accountNumber?: string });

/** One admin "Reveal" of someone's full account number (the audit log) */
export interface PaymentAccessEntry {
  id: string;
  /** The admin who revealed it */
  viewerId: string;
  /** Whose account number it was */
  userId: string;
  viewedAt: string;
}

/**
 * Editable payment fields while the form is open. Every field is kept so switching
 * between Zelle and bank doesn't wipe what was typed; only the chosen method is saved.
 * `method: ""` means no payment info.
 */
export interface PaymentDraft {
  method: PaymentMethod | "";
  zelleTag: string;
  zellePhone: string;
  bankName: string;
  accountHolder: string;
  routingNumber: string;
  /** A new account number being typed; empty keeps the one on file */
  accountNumber: string;
  /** Last 4 digits of the account number on file ("" when there is none) */
  accountLast4: string;
  accountType: BankAccountType;
}

/** Everything the profile form edits (Profile fields with the payment draft instead of PaymentInfo) */
export interface ProfileDraft {
  name: string;
  preferredName: string;
  phone: string;
  skills: string[];
  languages: string[];
  education: Education[];
  certificates: Certificate[];
  jobs: Job[];
  payment: PaymentDraft;
}

/** Background sections whose entries are added and edited one at a time */
export type EntrySection = "education" | "certificates" | "jobs";

/** Form-level error keys; each one belongs to a tab (see `ERROR_TAB` in utils) */
export type ProfileErrorKey =
  | "name"
  | "phone"
  | "education"
  | "certificates"
  | "jobs"
  | "zelle"
  | "bankName"
  | "accountHolder"
  | "routingNumber"
  | "accountNumber"
  | "form";

export type ProfileErrors = Partial<Record<ProfileErrorKey, string>>;

/** Changes one part of the draft and clears the errors listed in `clears` */
export type UpdateDraft = <K extends keyof ProfileDraft>(key: K, value: ProfileDraft[K], clears?: ProfileErrorKey | ProfileErrorKey[]) => void;

/** New password + confirmation (first-login setup and the Security section) */
export interface PasswordDraft {
  password: string;
  confirmPassword: string;
}

export type PasswordErrors = Partial<Record<keyof PasswordDraft | "form", string>>;

/** The first-login setup form: basic info and a new password */
export interface OnboardingDraft extends PasswordDraft {
  name: string;
  preferredName: string;
  phone: string;
}

export type OnboardingErrors = Partial<Record<keyof OnboardingDraft | "form", string>>;
