import { useState } from "react";
import Icon from "@icons/Icon";
import { cn } from "@lib/cn";
import { inputClass } from "@styles/ui";
import type { PasswordDraft, PasswordErrors } from "../types";
import { PASSWORD_HINT } from "../utils";
import { FieldLabel } from "./FormFields";

interface PasswordFieldsProps {
  /** Prefix for the input ids, so two forms on one page don't clash */
  idPrefix: string;
  draft: PasswordDraft;
  errors: PasswordErrors;
  onChange: (key: keyof PasswordDraft, value: string) => void;
}

/** New password and Confirm password, side by side on wide screens; one show / hide setting for both */
export default function PasswordFields({ idPrefix, draft, errors, onChange }: PasswordFieldsProps) {
  const [show, setShow] = useState(false);

  return (
    <div className="grid gap-4.5 sm:grid-cols-2">
      <PasswordInput
        id={`${idPrefix}-password`}
        label="New password"
        hint={PASSWORD_HINT}
        value={draft.password}
        error={errors.password}
        show={show}
        onToggleShow={() => setShow((s) => !s)}
        onChange={(v) => onChange("password", v)}
      />
      <PasswordInput
        id={`${idPrefix}-confirm`}
        label="Confirm password"
        value={draft.confirmPassword}
        error={errors.confirmPassword}
        show={show}
        onToggleShow={() => setShow((s) => !s)}
        onChange={(v) => onChange("confirmPassword", v)}
      />
    </div>
  );
}

interface PasswordInputProps {
  id: string;
  label: string;
  hint?: string;
  value: string;
  error?: string;
  show: boolean;
  onToggleShow: () => void;
  onChange: (value: string) => void;
}

function PasswordInput({ id, label, hint, value, error, show, onToggleShow, onChange }: PasswordInputProps) {
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;

  return (
    <div>
      <FieldLabel htmlFor={id} label={label} required />
      <div className="relative">
        <input
          id={id}
          type={show ? "text" : "password"}
          autoComplete="new-password"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={!!error}
          aria-describedby={describedBy}
          className={cn(inputClass, "w-full pr-11")}
        />
        <button
          type="button"
          onClick={onToggleShow}
          aria-label={show ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          className="absolute top-1/2 right-2 flex size-7.5 -translate-y-1/2 items-center justify-center rounded-md text-muted hover:bg-hover hover:text-ink">
          <Icon name={show ? "eyeOff" : "eye"} size={18} />
        </button>
      </div>
      {hint && !error && (
        <p id={`${id}-hint`} className="mt-1 text-xs text-subtle">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
