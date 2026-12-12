import { Link } from "react-router";
import Icon from "@icons/Icon";
import { cn } from "@lib/cn";
import { inputClass, labelClass, primaryButtonClass } from "@styles/ui";
import type { LoginFormStore } from "../hooks";

interface LoginFormProps {
  form: LoginFormStore;
  /** Focused after a failed attempt about that field */
  emailRef: React.RefObject<HTMLInputElement | null>;
  passwordRef: React.RefObject<HTMLInputElement | null>;
}

/** The sign-in card: email, password (with show / hide), the error under the field it's about, and Sign in */
export default function LoginForm({ form, emailRef, passwordRef }: LoginFormProps) {
  const emailError = form.errorFor("email");
  const passwordError = form.errorFor("password");

  return (
    <form action={form.submit} noValidate className="flex flex-col gap-4 rounded-card border bg-surface p-6 shadow-lg shadow-slate-900/5 sm:p-8">
      <div>
        <label htmlFor="email" className={labelClass}>
          Email
        </label>
        <input
          ref={emailRef}
          id="email"
          type="email"
          autoComplete="username"
          value={form.email}
          onChange={(e) => form.setEmail(e.target.value)}
          placeholder="you@portal.com"
          aria-invalid={!!emailError}
          aria-describedby={emailError ? "email-error" : undefined}
          className={cn(inputClass, "w-full")}
        />
        {emailError && (
          <p id="email-error" className="mt-1.5 text-caption text-danger">
            {emailError}
          </p>
        )}
      </div>

      <div>
        <div className="flex items-baseline justify-between">
          <label htmlFor="password" className={labelClass}>
            Password
          </label>
          <Link to="/forgot-password" className="text-xs font-semibold text-primary hover:underline">
            Forgot password?
          </Link>
        </div>
        <div className="relative">
          <input
            ref={passwordRef}
            id="password"
            type={form.showPassword ? "text" : "password"}
            autoComplete="current-password"
            value={form.password}
            onChange={(e) => form.setPassword(e.target.value)}
            placeholder="••••••••"
            aria-invalid={!!passwordError}
            aria-describedby={passwordError ? "password-error" : undefined}
            className={cn(inputClass, "w-full pr-11")}
          />
          <button
            type="button"
            onClick={form.toggleShowPassword}
            aria-label={form.showPassword ? "Hide password" : "Show password"}
            className="absolute top-1/2 right-2 flex size-7.5 -translate-y-1/2 items-center justify-center rounded-md text-muted hover:bg-hover hover:text-ink">
            <Icon name={form.showPassword ? "eyeOff" : "eye"} size={18} />
          </button>
        </div>
        {passwordError && (
          <p id="password-error" className="mt-1.5 text-caption text-danger">
            {passwordError}
          </p>
        )}
      </div>

      <button type="submit" disabled={form.pending} className={cn(primaryButtonClass, "mt-1 w-full py-2.5")}>
        {form.pending ? "Signing in…" : "Sign in"}
      </button>

      <p className="text-center text-xs text-muted">Don't have access? Contact your program administrator.</p>
    </form>
  );
}
