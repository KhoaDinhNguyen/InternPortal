import { cn } from "@lib/cn";
import { inputClass, labelClass } from "@styles/ui";
import type { BankAccountType, PaymentDraft, PaymentMethod, ProfileErrors, UpdateDraft } from "../types";
import { maskDigits } from "../utils";
import { TextField } from "./FormFields";

const METHODS: { id: PaymentMethod | ""; label: string; hint: string }[] = [
  { id: "zelle", label: "Zelle", hint: "Zelle tag or phone number" },
  { id: "bank", label: "Bank account", hint: "Direct deposit" },
  { id: "", label: "Not now", hint: "Add it later" },
];

/**
 * Tab 3: how the user gets paid, by Zelle (tag or phone) or bank account. With a bank account
 * on file, the account number field is for a new number only: blank keeps the saved one.
 */
export default function PaymentTab({ payment, update, errors }: { payment: PaymentDraft; update: UpdateDraft; errors: ProfileErrors }) {
  const set = (patch: Partial<PaymentDraft>, clears: Parameters<UpdateDraft>[2]) => update("payment", { ...payment, ...patch }, clears);
  // The saved account number is never sent back to the browser, only its last 4 digits
  const onFile = maskDigits(payment.accountLast4);

  return (
    <div className="flex flex-col gap-5">
      <fieldset>
        <legend className={labelClass}>Payment method</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {METHODS.map((m) => {
            const checked = payment.method === m.id;
            return (
              <label
                key={m.label}
                className={cn(
                  "flex cursor-pointer items-start gap-2.5 rounded-card border p-3 transition-colors",
                  checked ? "border-primary bg-primary-light" : "hover:bg-hover",
                )}>
                <input
                  type="radio"
                  name="payment-method"
                  value={m.id}
                  checked={checked}
                  onChange={() => set({ method: m.id }, ["zelle", "bankName", "accountHolder", "routingNumber", "accountNumber"])}
                  className="mt-0.5 accent-primary"
                />
                <span>
                  <span className={cn("block text-sm font-bold", checked && "text-primary")}>{m.label}</span>
                  <span className="block text-xs text-muted">{m.hint}</span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {payment.method === "zelle" && (
        <div className="flex flex-col gap-4">
          <p className="text-xs text-muted">Fill in at least one. Use the tag or phone number your Zelle account is registered with.</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <TextField
              id="pay-zelle-tag"
              label="Zelle tag"
              value={payment.zelleTag}
              onChange={(zelleTag) => set({ zelleTag }, "zelle")}
              placeholder="@jordanlee"
            />
            <TextField
              id="pay-zelle-phone"
              label="Zelle phone number"
              type="tel"
              autoComplete="tel"
              value={payment.zellePhone}
              onChange={(zellePhone) => set({ zellePhone }, "zelle")}
              placeholder="555-123-4567"
            />
          </div>
          {errors.zelle && <p className="-mt-2 text-xs text-danger">{errors.zelle}</p>}
        </div>
      )}

      {payment.method === "bank" && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField
            id="pay-bank-name"
            label="Bank name"
            required
            value={payment.bankName}
            onChange={(bankName) => set({ bankName }, "bankName")}
            placeholder="Chase"
            error={errors.bankName}
          />
          <TextField
            id="pay-account-holder"
            label="Account holder name"
            required
            autoComplete="name"
            value={payment.accountHolder}
            onChange={(accountHolder) => set({ accountHolder }, "accountHolder")}
            placeholder="Jordan Lee"
            error={errors.accountHolder}
          />
          <TextField
            id="pay-routing"
            label="Routing number"
            required
            inputMode="numeric"
            autoComplete="off"
            value={payment.routingNumber}
            onChange={(routingNumber) => set({ routingNumber }, "routingNumber")}
            placeholder="9 digits"
            error={errors.routingNumber}
          />
          <div>
            <TextField
              id="pay-account"
              label={onFile ? "New account number" : "Account number"}
              required={!onFile}
              optional={!!onFile}
              inputMode="numeric"
              autoComplete="off"
              aria-describedby={onFile ? "pay-account-on-file" : undefined}
              value={payment.accountNumber}
              onChange={(accountNumber) => set({ accountNumber }, "accountNumber")}
              placeholder="4 to 17 digits"
              error={errors.accountNumber}
            />
            {onFile && (
              <p id="pay-account-on-file" className="mt-1 text-xs text-muted">
                On file: {onFile}. Leave blank to keep it.
              </p>
            )}
          </div>
          <div>
            <label htmlFor="pay-account-type" className={labelClass}>
              Account type
            </label>
            <select
              id="pay-account-type"
              value={payment.accountType}
              onChange={(e) => set({ accountType: e.target.value as BankAccountType }, undefined)}
              className={cn(inputClass, "w-full")}>
              <option value="checking">Checking</option>
              <option value="savings">Savings</option>
            </select>
          </div>
        </div>
      )}

      <p className="rounded-card bg-hover px-3.5 py-2.5 text-xs text-muted">
        Your account number is stored encrypted. After you save, the portal shows only its last 4 digits, here and in
        Request History. Admins see the full number only when they need to pay you, and every time they do is logged. You
        get a notice whenever your payment details change.
      </p>
    </div>
  );
}
