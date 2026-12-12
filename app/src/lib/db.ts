import type { Json } from "./database.types";
import type { AuthError } from "./supabase.types";
import { supabaseClient } from "./supabaseClient";

/**
 * Small helpers shared by the `*Api.ts` files: every API answers `{ data, error }` like
 * Supabase, with `error` as `{ message, status }` so the hooks don't care where it came from.
 */
export type Result<T> = { data: T; error: AuthError | null };

export const fail = (message: string, status = 400): AuthError => ({ message, status });

/** PostgREST / Postgres error codes the app turns into HTTP-like statuses */
const STATUS_BY_CODE: Record<string, number> = {
  "42501": 403, // insufficient privilege (RLS, or a raise with that code)
  P0002: 404, // no data found
  PGRST116: 404, // .single() found no row
  "23505": 409, // unique violation
};

interface DbError {
  message: string;
  code?: string;
}

/** A Supabase error as the app's error, or null. RPC `raise exception` messages are shown as they are. */
export function dbError(error: DbError | null | undefined): AuthError | null {
  if (!error) return null;
  return { message: error.message, status: (error.code && STATUS_BY_CODE[error.code]) || 400 };
}

export const NOT_SIGNED_IN = fail("Not signed in", 401);

/** The signed-in user's id, read from the saved session (no network call) */
export async function myId(): Promise<string | null> {
  const { data } = await supabaseClient.auth.getSession();
  return data.session?.user.id ?? null;
}

/** Rows a JSON column holds, typed the way the app wrote them */
export const fromJson = <T>(value: unknown): T => value as T;

/** An app value for a JSON column or argument (always an object, array or string here, never null) */
export const toJson = (value: unknown) => value as NonNullable<Json>;

/** A `YYYY-MM-DD` key for today in the browser's time zone */
export function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** "HH:MM" from a Postgres `time` ("09:00:00") */
export const hhmm = (time: string) => time.slice(0, 5);
