import { useActionState, useEffect, useRef, useState } from "react";
import { authApi } from "../../lib/authApi";
import type { DemoAccount, LoginField, LoginState } from "./types";
import { NO_LOGIN_ERROR, loginInputError } from "./utils";

/**
 * Sign-in form state. A failed attempt puts its message on one field (email, or
 * password for a wrong password) and moves focus there; typing in the fields hides it.
 */
export function useLoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  // The attempt whose message the user has since typed over
  const [seen, setSeen] = useState<LoginState | null>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  const [result, submit, pending] = useActionState(async (): Promise<LoginState> => {
    const invalid = loginInputError(email, password);
    if (invalid) return invalid;

    const outcome = await authApi.signIn(email, password);
    return outcome.field ? outcome : NO_LOGIN_ERROR;
  }, NO_LOGIN_ERROR);

  // After a failed attempt, put the cursor in the field to fix
  useEffect(() => {
    if (result.field === "email") emailRef.current?.focus();
    if (result.field === "password") passwordRef.current?.focus();
  }, [result]);

  const error = result === seen ? NO_LOGIN_ERROR : result;
  const errorFor = (field: LoginField) => (error.field === field ? error.message : "");

  function edit(set: (value: string) => void) {
    return (value: string) => {
      set(value);
      setSeen(result);
    };
  }

  function fill(account: DemoAccount) {
    setEmail(account.email);
    setPassword(account.password);
    setSeen(result);
  }

  return {
    email,
    setEmail: edit(setEmail),
    password,
    setPassword: edit(setPassword),
    showPassword,
    toggleShowPassword: () => setShowPassword((s) => !s),
    emailRef,
    passwordRef,
    errorFor,
    submit,
    pending,
    fill,
  };
}

/** The form state without its input refs (those are passed to the inputs separately) */
export type LoginFormStore = Omit<ReturnType<typeof useLoginForm>, "emailRef" | "passwordRef">;

/** Forgot password: sends the reset link; always shows the same message, account or not */
export function useForgotPassword() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);

  async function submit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const invalid = loginInputError(email, "-");
    if (invalid) return setError(invalid.message);

    setSending(true);
    const { error: failed } = await authApi.sendPasswordReset(email);
    setSending(false);
    if (failed) return setError(failed.message);
    setError("");
    setSent(true);
  }

  return {
    email,
    setEmail: (value: string) => {
      setEmail(value);
      setError("");
    },
    error,
    sent,
    sending,
    submit,
  };
}
