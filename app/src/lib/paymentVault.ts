import type { Profile, ProfileInput } from "../features/login/types";
import type { PaymentInfo, PaymentInput } from "../features/profile/types";
import type { UserNotification } from "../features/requests/types";
import { BANK_VAULT_KEY, NOTIFICATIONS_KEY, readList, writeList } from "./mockStore";

/*
 * Mock of how the database keeps bank account numbers (docs/supabase-setup.md, 4.1):
 * - The full number lives only in the vault, never in a profile or a request
 * - Profiles and requests keep its last 4 digits (`accountLast4`)
 * - A number sent with a profile update waits under the request until an admin reviews it
 * Swapped for Supabase Vault and the profile RPCs once the backend exists.
 */

interface VaultEntry {
  /** `user:<id>` for the account on file, `request:<id>` for a number waiting for review */
  ref: string;
  accountNumber: string;
}

export const accountRef = (userId: string) => `user:${userId}`;
export const requestRef = (requestId: string) => `request:${requestId}`;

const readVault = () => readList<VaultEntry>(BANK_VAULT_KEY);

export function vaultGet(ref: string): string | null {
  return readVault().find((e) => e.ref === ref)?.accountNumber ?? null;
}

export function vaultPut(ref: string, accountNumber: string) {
  writeList(BANK_VAULT_KEY, [...readVault().filter((e) => e.ref !== ref), { ref, accountNumber }]);
}

export function vaultDelete(ref: string) {
  const vault = readVault();
  if (vault.some((e) => e.ref === ref)) writeList(BANK_VAULT_KEY, vault.filter((e) => e.ref !== ref));
}

const digits = (value: string) => value.replace(/\D/g, "");

/** A payment ready to store: masked, plus the new full number (if any) for the vault */
export interface SealedPayment {
  payment?: PaymentInfo;
  accountNumber: string | null;
}

/**
 * Splits the full account number off a payment being saved and keeps only its last 4 digits.
 * A bank account sent without a number keeps `current`'s (the account on file); with none on
 * file that is an error. Mirrors `apply_profile` / `save_my_profile` in the setup guide.
 */
export function sealPayment(input: PaymentInput | undefined, current: PaymentInfo | undefined): { data: SealedPayment; error: string | null } {
  if (!input) return { data: { accountNumber: null }, error: null };
  if (input.method === "zelle") {
    return { data: { payment: { method: "zelle", zelleTag: input.zelleTag, zellePhone: input.zellePhone }, accountNumber: null }, error: null };
  }

  const accountNumber = digits(input.accountNumber ?? "") || null;
  if (accountNumber && (accountNumber.length < 4 || accountNumber.length > 17)) {
    return { data: { accountNumber: null }, error: "Account number must be 4 to 17 digits" };
  }
  const accountLast4 = accountNumber ? accountNumber.slice(-4) : current?.method === "bank" ? current.accountLast4 : "";
  if (!accountLast4) return { data: { accountNumber: null }, error: "Enter the account number" };

  return {
    data: {
      payment: {
        method: "bank",
        bankName: input.bankName,
        accountHolder: input.accountHolder,
        routingNumber: digits(input.routingNumber),
        accountType: input.accountType,
        accountLast4,
      },
      accountNumber,
    },
    error: null,
  };
}

/** The profile as stored: `input` with its payment swapped for the sealed (masked) one */
export function storedProfile(input: ProfileInput, payment: PaymentInfo | undefined): Profile {
  const profile: Profile = { ...input, payment };
  if (!payment) delete profile.payment;
  return profile;
}

/** Same payment details, ignoring key order */
const samePayment = (a?: PaymentInfo, b?: PaymentInfo) =>
  JSON.stringify(a ?? null, a && Object.keys(a).sort()) === JSON.stringify(b ?? null, b && Object.keys(b).sort());

/**
 * Makes `sealed` the user's payment on file: a new number replaces the one in the vault, and
 * no bank account removes it. Tells the owner when anything changed, since a swapped account
 * number is a common fraud (the database does this with a trigger).
 */
export function applySealedPayment(userId: string, previous: PaymentInfo | undefined, sealed: SealedPayment) {
  if (sealed.payment?.method !== "bank") vaultDelete(accountRef(userId));
  else if (sealed.accountNumber) vaultPut(accountRef(userId), sealed.accountNumber);

  if (sealed.accountNumber || !samePayment(previous, sealed.payment)) announcePaymentChange(userId);
}

function announcePaymentChange(userId: string) {
  const notice: UserNotification = {
    id: Date.now() * 1000 + Math.floor(Math.random() * 500),
    userId,
    kind: "paymentChanged",
    title: "Payment details changed",
    body: "Your payment details were updated. If you didn't make this change, tell an admin right away.",
    createdAt: new Date().toISOString(),
  };
  writeList(NOTIFICATIONS_KEY, [...readList<UserNotification>(NOTIFICATIONS_KEY), notice]);
}

/* ---------- Data saved before account numbers moved to the vault ---------- */

type LegacyPayment = PaymentInfo & { accountNumber?: string };

/** A stored profile without a full account number: `vaultRef` gets the number, when given */
export function withoutAccountNumber(profile: Profile, vaultRef?: string): Profile {
  const payment = profile.payment as LegacyPayment | undefined;
  if (payment?.method !== "bank" || payment.accountNumber === undefined) return profile;

  const { accountNumber, ...rest } = payment;
  const number = digits(accountNumber);
  if (vaultRef && number && !vaultGet(vaultRef)) vaultPut(vaultRef, number);
  return { ...profile, payment: { ...rest, accountLast4: rest.accountLast4 ?? number.slice(-4) } };
}

/** Whether a stored profile still has a full account number in it */
export const hasAccountNumber = (profile: Profile | null | undefined) =>
  (profile?.payment as LegacyPayment | undefined)?.accountNumber !== undefined;
