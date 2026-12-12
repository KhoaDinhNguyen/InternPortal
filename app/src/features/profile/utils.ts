import type { Profile, ProfileInput, UserRole } from "../login/types";
import type { User } from "../../lib/supabase.types";
import type {
  Certificate,
  Duration,
  Education,
  EntrySection,
  Job,
  OnboardingDraft,
  OnboardingErrors,
  PasswordDraft,
  PasswordErrors,
  PaymentDraft,
  PaymentInfo,
  PaymentInput,
  ProfileDraft,
  ProfileErrorKey,
  ProfileErrors,
  ProfileSection,
  ProfileTab,
} from "./types";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2024-09" → "Sep 2024"; anything else is returned as is */
export function formatMonth(value: string) {
  const match = /^(\d{4})-(\d{2})$/.exec(value);
  if (!match) return value;

  return `${MONTHS[Number(match[2]) - 1]} ${match[1]}`;
}

/** "Sep 2022 – Present", "Sep 2022 – May 2026", or "" when there is no start */
export function formatDuration({ start, end }: Duration) {
  if (!start) return "";

  return `${formatMonth(start)} – ${end ? formatMonth(end) : "Present"}`;
}

export const digitsOnly = (value: string) => value.replace(/\D/g, "");

/** Only the last 4 digits stay readable: "••••6789" */
export function maskDigits(value: string) {
  const digits = digitsOnly(value);
  if (!digits) return "";

  return `••••${digits.slice(-4)}`;
}

/** Adds `value` unless it is blank or already in the list (case doesn't matter) */
export function addUnique(list: string[], value: string) {
  const clean = value.trim().replace(/\s+/g, " ");
  if (!clean || list.some((item) => item.toLowerCase() === clean.toLowerCase())) return list;

  return [...list, clean];
}

/* ---------- One-line summaries (Request History shows old → new with these) ---------- */

const withDuration = (text: string, d: Duration) => {
  const when = formatDuration(d);
  return when ? `${text} (${when})` : text;
};

export const educationSummary = (list: Education[] = []) =>
  list.map((e) => withDuration([e.degree, e.school].filter(Boolean).join(", "), e)).join("; ");

export const certificateSummary = (list: Certificate[] = []) => list.map((c) => c.title).join("; ");

export const jobSummary = (list: Job[] = []) => list.map((j) => withDuration(`${j.title} at ${j.company}`, j)).join("; ");

/** Never shows a full account or routing number */
export function paymentSummary(payment?: PaymentInfo) {
  if (!payment) return "";
  if (payment.method === "zelle") return `Zelle: ${[payment.zelleTag, payment.zellePhone].filter(Boolean).join(" · ")}`;

  return `Bank: ${payment.bankName} ${payment.accountType} ${maskDigits(payment.accountLast4)} (routing ${maskDigits(payment.routingNumber)})`;
}

/* ---------- Draft <-> Profile ---------- */

const EMPTY_PAYMENT: PaymentDraft = {
  method: "",
  zelleTag: "",
  zellePhone: "",
  bankName: "",
  accountHolder: "",
  routingNumber: "",
  accountNumber: "",
  accountLast4: "",
  accountType: "checking",
};

/** Form state for a saved profile, or a blank one on first login */
export function toDraft(profile: Profile | null): ProfileDraft {
  return {
    name: profile?.name ?? "",
    preferredName: profile?.preferredName ?? "",
    phone: profile?.phone ?? "",
    skills: profile?.skills ?? [],
    languages: profile?.languages ?? [],
    education: profile?.education ?? [],
    certificates: profile?.certificates ?? [],
    jobs: profile?.jobs ?? [],
    payment: { ...EMPTY_PAYMENT, ...profile?.payment },
  };
}

/** Every text field of an entry, trimmed */
export const trimEntry = <T extends object>(entry: T): T =>
  Object.fromEntries(Object.entries(entry).map(([k, v]) => [k, typeof v === "string" ? v.trim() : v])) as T;

const endsBeforeStart = (d: Duration) => !!d.start && !!d.end && d.end < d.start;

/* ---------- Checks run by an entry's Add / Update button (null = OK) ---------- */

export function educationError(e: Education) {
  if (!e.school.trim()) return "School is required";
  if (endsBeforeStart(e)) return "The end date is before the start date";
  return null;
}

export const certificateError = (c: Certificate) => (c.title.trim() ? null : "Title is required");

export function jobError(j: Job) {
  if (!j.title.trim() || !j.company.trim()) return "Job title and company are required";
  if (endsBeforeStart(j)) return "The end date is before the start date";
  return null;
}

function toPayment(p: PaymentDraft): PaymentInput | undefined {
  if (p.method === "zelle") return { method: "zelle", zelleTag: p.zelleTag.trim(), zellePhone: p.zellePhone.trim() };
  if (p.method === "bank") {
    const accountNumber = digitsOnly(p.accountNumber);
    return {
      method: "bank",
      bankName: p.bankName.trim(),
      accountHolder: p.accountHolder.trim(),
      routingNumber: digitsOnly(p.routingNumber),
      accountType: p.accountType,
      // Left blank: the server keeps the number on file
      ...(accountNumber && { accountNumber }),
    };
  }

  return undefined;
}

/**
 * The profile to save: trimmed, only the chosen payment method kept. Education, certificate
 * and job entries were already checked and trimmed by their Add / Update button.
 */
export function draftToProfile(d: ProfileDraft): ProfileInput {
  const name = d.name.trim();
  const payment = toPayment(d.payment);

  return {
    name,
    preferredName: d.preferredName.trim() || name.split(" ")[0],
    phone: d.phone.trim(),
    skills: d.skills,
    languages: d.languages,
    education: d.education,
    certificates: d.certificates,
    jobs: d.jobs,
    ...(payment && { payment }),
  };
}

const OPEN_ENTRY_ERROR = "Click Add or Update to keep this entry, or Cancel to discard it";

/**
 * Every rule the form checks before saving; empty when the draft can be saved.
 * `openSections` are the entry sections with an entry still being edited.
 */
export function validateDraft(d: ProfileDraft, openSections: EntrySection[] = []): ProfileErrors {
  const errors: ProfileErrors = {};

  if (!d.name.trim()) errors.name = "Full name is required";
  if (!d.phone.trim()) errors.phone = "Phone number is required";
  for (const section of openSections) errors[section] = OPEN_ENTRY_ERROR;

  const p = d.payment;
  if (p.method === "zelle") {
    const phoneDigits = digitsOnly(p.zellePhone);
    if (!p.zelleTag.trim() && !phoneDigits) errors.zelle = "Enter your Zelle tag or the phone number linked to Zelle";
    else if (phoneDigits && (phoneDigits.length < 10 || phoneDigits.length > 11)) errors.zelle = "Enter a 10-digit phone number";
  }
  if (p.method === "bank") {
    if (!p.bankName.trim()) errors.bankName = "Bank name is required";
    if (!p.accountHolder.trim()) errors.accountHolder = "Account holder name is required";
    if (digitsOnly(p.routingNumber).length !== 9) errors.routingNumber = "Routing number must be 9 digits";
    const account = digitsOnly(p.accountNumber).length;
    // Blank keeps the number on file, so it's only required when there is none
    if (account === 0 && !p.accountLast4) errors.accountNumber = "Account number is required";
    else if (account > 0 && (account < 4 || account > 17)) errors.accountNumber = "Account number must be 4 to 17 digits";
  }

  return errors;
}

/** Which tab shows each error, so saving can jump to the first problem */
export const ERROR_TAB: Record<ProfileErrorKey, ProfileTab | null> = {
  name: "basic",
  phone: "basic",
  education: "background",
  certificates: "background",
  jobs: "background",
  zelle: "payment",
  bankName: "payment",
  accountHolder: "payment",
  routingNumber: "payment",
  accountNumber: "payment",
  form: null,
};

/** The profile parts that share one draft, in nav order */
export const PROFILE_TABS: { id: ProfileTab; label: string }[] = [
  { id: "basic", label: "Basic info" },
  { id: "background", label: "Background" },
  { id: "payment", label: "Payment" },
];

/** Every section of the profile page's side nav, top to bottom */
export const PROFILE_SECTIONS: { id: ProfileSection; label: string; description: string }[] = [
  { id: "basic", label: "Basic info", description: "Your name and how to reach you." },
  { id: "background", label: "Background", description: "Skills, languages, education, certificates and work history." },
  { id: "payment", label: "Payment", description: "How you'd like to be paid." },
  { id: "forms", label: "Forms", description: "Award forms sent to you. Open one to see its details." },
  { id: "security", label: "Security", description: "Your sign-in email and password." },
];

/** The sections a role sees: admins aren't sent forms, so they have no Forms section */
export function sectionsFor(role: UserRole | null) {
  return PROFILE_SECTIONS.filter((s) => s.id !== "forms" || role !== "admin");
}

/** Whether `value` (e.g. from `?section=`) is one of the role's sections */
export function isSectionFor(role: UserRole | null, value: string | null): value is ProfileSection {
  return sectionsFor(role).some((s) => s.id === value);
}

/** Basic info, Background and Payment share the profile draft and its save button */
export const isProfileTab = (section: ProfileSection): section is ProfileTab => PROFILE_TABS.some((t) => t.id === section);

export const sectionNavId = (section: ProfileSection) => `profile-nav-${section}`;

/** The first tab (left to right) that has an error, or null */
export function firstErrorTab(errors: ProfileErrors): ProfileTab | null {
  const tabs = (Object.keys(errors) as ProfileErrorKey[]).filter((k) => errors[k]).map((k) => ERROR_TAB[k]);

  return PROFILE_TABS.find((t) => tabs.includes(t.id))?.id ?? null;
}

/* ---------- Passwords and first login ---------- */

/** Same rules as the auth mock: 8+ characters with a letter and a number, typed the same twice */
export function passwordErrors({ password, confirmPassword }: PasswordDraft): PasswordErrors {
  const errors: PasswordErrors = {};

  if (!password) errors.password = "Enter a new password";
  else if (password.length < 8) errors.password = "Use at least 8 characters";
  else if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) errors.password = "Use at least one letter and one number";

  if (!confirmPassword) errors.confirmPassword = "Type the new password again";
  else if (password && confirmPassword !== password) errors.confirmPassword = "The passwords don't match";

  return errors;
}

export const PASSWORD_HINT = "At least 8 characters, with a letter and a number.";

/**
 * Interns, Intern Leaders and NorthStar members must finish first-login setup
 * (basic info + their own password) before anything else. Admins go straight
 * to the profile page instead when they have no profile yet.
 */
export function needsOnboarding(user: User) {
  return user.role !== "admin" && (!user.profile || !!user.mustChangePassword);
}

/**
 * Everything the first-login form checks before saving; empty when it can be saved.
 * `needsPassword` is false once the new password is set (e.g. the info failed to save after it).
 */
export function validateOnboarding(d: OnboardingDraft, needsPassword = true): OnboardingErrors {
  const errors: OnboardingErrors = {};

  if (!d.name.trim()) errors.name = "Full name is required";
  if (!d.phone.trim()) errors.phone = "Phone number is required";
  return needsPassword ? { ...errors, ...passwordErrors(d) } : errors;
}

/**
 * The profile to save from the first-login form: the basic fields, with anything
 * already saved (background, payment) kept as it was
 */
export function onboardingProfile(d: OnboardingDraft, saved: Profile | null): Profile {
  const name = d.name.trim();
  return {
    ...saved,
    name,
    preferredName: d.preferredName.trim() || name.split(" ")[0],
    phone: d.phone.trim(),
  };
}

/* ---------- Profile photo ---------- */

/** Largest photo file accepted before it's shrunk (5 MB) */
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
/** Side of the stored square photo, in px (sharp at the 72 px banner size on high-density screens) */
const PHOTO_SIDE = 256;

export const PHOTO_HINT = "Optional. A JPG, PNG or GIF up to 5 MB. Everyone in the portal can see it.";

/** Why a picked file can't be the profile photo, or null */
export function photoFileError(file: File): string | null {
  if (!file.type.startsWith("image/")) return "Choose an image file (JPG, PNG or GIF).";
  if (file.size > MAX_PHOTO_BYTES) return "Choose a photo of 5 MB or smaller.";
  return null;
}

/** Crops the middle square of a photo and shrinks it to PHOTO_SIDE px, as a JPEG data URL */
export async function photoToDataUrl(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Couldn't read that image"));
      image.src = url;
    });

    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = PHOTO_SIDE;
    canvas.height = PHOTO_SIDE;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Couldn't read that image");

    // JPEG has no transparency: paint white behind see-through PNGs instead of black
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, PHOTO_SIDE, PHOTO_SIDE);
    ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, PHOTO_SIDE, PHOTO_SIDE);
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}
