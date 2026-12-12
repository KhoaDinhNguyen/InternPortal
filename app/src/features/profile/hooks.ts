import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { useToast } from "@components/toast/toastContext";
import { authApi } from "../../lib/authApi";
import type { User } from "../../lib/supabase.types";
import { useAuth } from "../login/useAuth";
import type {
  EntrySection,
  OnboardingDraft,
  OnboardingErrors,
  PasswordDraft,
  PasswordErrors,
  ProfileDraft,
  ProfileErrors,
  ProfileSection,
  UpdateDraft,
} from "./types";
import {
  digitsOnly,
  draftToProfile,
  firstErrorTab,
  isSectionFor,
  onboardingProfile,
  passwordErrors,
  photoFileError,
  photoToDataUrl,
  toDraft,
  validateDraft,
  validateOnboarding,
} from "./utils";

/**
 * Which profile section is open. Kept in `?section=` so a link (or a reload)
 * opens the same section; anything unknown falls back to Basic info.
 */
export function useProfileSection(user: User) {
  const [params, setParams] = useSearchParams();
  const raw = params.get("section");
  const section: ProfileSection = isSectionFor(user.role, raw) ? raw : "basic";

  function setSection(next: ProfileSection) {
    setParams(next === "basic" ? {} : { section: next }, { replace: true });
  }

  return { section, setSection };
}

/**
 * State and save action for Basic info, Background and Payment, which share one draft.
 * - First save (an admin with no profile yet) and admins save directly
 * - Everyone else sends the change to an admin for approval
 * `onError` opens the first section with a problem.
 */
export function useProfileForm(user: User, onError: (section: ProfileSection) => void) {
  const navigate = useNavigate();
  const toast = useToast();
  const { reload } = useAuth();

  // Captured once: after the first save `user.profile` becomes non-null,
  // and the heading shouldn't flip to "Edit" during the redirect
  const [isEditing] = useState(!!user.profile);
  const needsApproval = isEditing && user.role !== "admin";

  const [draft, setDraft] = useState<ProfileDraft>(() => toDraft(user.profile));
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [saving, setSaving] = useState(false);
  // Entry sections with an entry open in its editor (not yet added / updated)
  const [openSections, setOpenSections] = useState<EntrySection[]>([]);

  /** Changes one part of the draft and clears the error shown for it */
  const update: UpdateDraft = (key, value, clears) => {
    setDraft((d) => ({ ...d, [key]: value }));
    if (!clears) return;

    const keys = Array.isArray(clears) ? clears : [clears];
    setErrors((e) => ({ ...e, ...Object.fromEntries(keys.map((k) => [k, ""])) }));
  };

  /** Called by an entry section when its editor opens or closes */
  function setSectionOpen(section: EntrySection, open: boolean) {
    setOpenSections((list) => (open ? [...list.filter((s) => s !== section), section] : list.filter((s) => s !== section)));
    if (!open) setErrors((e) => ({ ...e, [section]: "" }));
  }

  async function submit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();

    const found = validateDraft(draft, openSections);
    const errorTab = firstErrorTab(found);
    if (errorTab) {
      setErrors(found);
      onError(errorTab);
      return;
    }

    const profile = draftToProfile(draft);
    setSaving(true);
    // The server decides: admins and first saves apply now, anyone else's change waits for an admin
    const { error } = await authApi.saveMyProfile(profile);
    if (!error && !needsApproval) await reload();
    setSaving(false);

    if (error) return setErrors({ form: error.message });

    // Don't keep a typed account number in memory once it's saved; show its last 4 digits instead
    // (a change waiting for approval doesn't touch the number on file yet)
    const typed = digitsOnly(draft.payment.accountNumber);
    setDraft((d) => ({
      ...d,
      payment: { ...d.payment, accountNumber: "", ...(typed && !needsApproval && { accountLast4: typed.slice(-4) }) },
    }));
    setErrors({});
    toast(needsApproval ? "Update sent — an admin will review it" : isEditing ? "Profile saved" : "Profile saved — welcome!");
    // The first save unlocks the portal; later saves stay on the page
    if (!isEditing) navigate("/", { replace: true });
  }

  return { draft, update, errors, saving, isEditing, needsApproval, submit, setSectionOpen };
}

const EMPTY_PASSWORD: PasswordDraft = { password: "", confirmPassword: "" };

/** Security section: choose a new password (typed twice). Saves straight away, no approval. */
export function usePasswordChange() {
  const toast = useToast();
  const [draft, setDraft] = useState<PasswordDraft>(EMPTY_PASSWORD);
  const [errors, setErrors] = useState<PasswordErrors>({});
  const [saving, setSaving] = useState(false);

  function update(key: keyof PasswordDraft, value: string) {
    setDraft((d) => ({ ...d, [key]: value }));
    setErrors((e) => ({ ...e, [key]: "", form: "" }));
  }

  async function submit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();

    const found = passwordErrors(draft);
    if (Object.keys(found).length > 0) return setErrors(found);

    setSaving(true);
    const { error } = await authApi.changePassword(draft.password);
    setSaving(false);

    // "same_password" / "weak_password" belong under the password field
    if (error) return setErrors(error.field === "password" ? { password: error.message } : { form: error.message });

    setDraft(EMPTY_PASSWORD);
    setErrors({});
    toast("Password updated");
  }

  return { draft, update, errors, saving, submit };
}

/**
 * First-login setup for interns and NorthStar members: basic info and their own
 * password, saved together. Afterwards the portal opens.
 */
export function useOnboarding(user: User) {
  const navigate = useNavigate();
  const toast = useToast();
  const { reload } = useAuth();
  const [draft, setDraft] = useState<OnboardingDraft>(() => ({
    name: user.profile?.name ?? "",
    preferredName: user.profile?.preferredName ?? "",
    phone: user.profile?.phone ?? "",
    password: "",
    confirmPassword: "",
  }));
  const [errors, setErrors] = useState<OnboardingErrors>({});
  const [saving, setSaving] = useState(false);

  function update(key: keyof OnboardingDraft, value: string) {
    setDraft((d) => ({ ...d, [key]: value }));
    setErrors((e) => ({ ...e, [key]: "", form: "" }));
  }

  async function submit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();

    const found = validateOnboarding(draft, !!user.mustChangePassword);
    if (Object.keys(found).length > 0) return setErrors(found);

    setSaving(true);
    // 1. The new password (the trigger then clears must_change_password)
    if (user.mustChangePassword) {
      const { error } = await authApi.changePassword(draft.password);
      if (error) {
        setSaving(false);
        return setErrors(error.field === "password" ? { password: error.message } : { form: error.message });
      }
    }
    // 2. Basic info
    const basics = onboardingProfile(draft, user.profile);
    const { error } = await authApi.completeOnboarding(basics.name, basics.preferredName, basics.phone);
    // 3. Pick up the new state before leaving /welcome
    await reload();
    setSaving(false);

    if (error) return setErrors({ form: error.message });

    toast("You're all set — welcome!");
    navigate("/", { replace: true });
  }

  return { draft, update, errors, saving, submit };
}

/**
 * The optional profile photo. Saves straight away (no admin approval) and shows everywhere the
 * user's avatar does; until there's one, the avatar shows their initials.
 * - `upload()`: checks the file, crops it square, shrinks it, saves it
 * - `remove()`: back to initials
 */
export function useProfilePhoto() {
  const toast = useToast();
  const { user, reload } = useAuth();
  const [busy, setBusy] = useState<"uploading" | "removing" | null>(null);
  const [error, setError] = useState("");

  async function save(dataUrl: string | null, done: string) {
    if (!user) return;
    const { error: failed } = await authApi.setPhoto(user.id, dataUrl);
    if (failed) return setError(failed.message);
    await reload();
    toast(done);
  }

  async function upload(file: File) {
    const problem = photoFileError(file);
    setError(problem ?? "");
    if (problem) return;

    setBusy("uploading");
    try {
      await save(await photoToDataUrl(file), "Profile photo updated");
    } catch {
      setError("Couldn't read that image. Try a different photo.");
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    setError("");
    setBusy("removing");
    await save(null, "Profile photo removed");
    setBusy(null);
  }

  return { busy, error, upload, remove };
}
