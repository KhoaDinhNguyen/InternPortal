import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

const url = import.meta.env.VITE_SUPABASE_URL;
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!url || !publishableKey) {
  throw new Error("Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in app/.env.local (and in Vercel)");
}

// `npm run dev:mock` (mode "mock") must only ever see the local stack's fake data
export const MOCK_MODE = import.meta.env.MODE === "mock";
if (MOCK_MODE && !["127.0.0.1", "localhost"].includes(new URL(url).hostname)) {
  throw new Error(`Mock mode only runs against local Supabase, not ${url}. Use npm run dev:mock (docs/mock-data.md).`);
}

/**
 * The real Supabase client. Only the publishable key belongs in the browser: RLS and the
 * database functions decide what each signed-in person can read and change.
 *
 * Every feature uses it. For fake test data, `npm run dev:mock` points it at a local Supabase
 * filled from supabase/seed.sql (docs/mock-data.md).
 */
export const supabaseClient = createClient<Database>(url, publishableKey);
