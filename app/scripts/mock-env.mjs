// `npm run dev:mock`, step 1: make sure the LOCAL Supabase stack (Docker) is running, then point
// the app at it by writing app/.env.mock.local. `vite --mode mock` reads that file in place of
// .env.local, so the real project's URL and key are never used. See docs/mock-data.md.
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const appDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const repoDir = path.resolve(appDir, "..");

/** Runs `npx supabase <args>` from the repo root (where supabase/config.jsonc lives) */
function supabase(args, showOutput = false) {
  return spawnSync(`npx supabase ${args}`, {
    cwd: repoDir,
    shell: true,
    encoding: "utf8",
    stdio: showOutput ? "inherit" : "pipe",
  });
}

/** The running stack's settings (API_URL, PUBLISHABLE_KEY / ANON_KEY, …), or null when it's down */
function localStack() {
  const result = supabase("status -o env");
  if (result.status !== 0 || !result.stdout) return null;
  const env = {};
  for (const line of result.stdout.split(/\r?\n/)) {
    const match = line.match(/^([A-Z_]+)="?(.*?)"?$/);
    if (match) env[match[1]] = match[2];
  }
  return env.API_URL ? env : null;
}

function stop(message) {
  console.error(`\n[dev:mock] ${message}\n`);
  process.exit(1);
}

let env = localStack();
if (!env) {
  console.log("[dev:mock] Starting local Supabase. The first run downloads the Docker images and loads the fake data (several minutes)...");
  if (supabase("start", true).status !== 0) stop("Couldn't start local Supabase. Open Docker Desktop, wait until it's running, and try again.");
  env = localStack();
}

const key = env?.PUBLISHABLE_KEY || env?.ANON_KEY;
if (!env || !key) stop("Local Supabase is running, but `supabase status` didn't show its URL and key.");

// Never point mock mode at anything but this machine
const host = new URL(env.API_URL).hostname;
if (host !== "127.0.0.1" && host !== "localhost") stop(`Refusing to use ${env.API_URL}: mock data only runs against the local stack.`);

writeFileSync(
  path.join(appDir, ".env.mock.local"),
  [
    "# Written by scripts/mock-env.mjs for `npm run dev:mock`: the LOCAL Supabase stack only.",
    "# Not a secret (the local stack's default key) and gitignored. Safe to delete.",
    `VITE_SUPABASE_URL=${env.API_URL}`,
    `VITE_SUPABASE_PUBLISHABLE_KEY=${key}`,
    "VITE_SHOW_DEMO_ACCOUNTS=true",
    "",
  ].join("\n"),
);

console.log(`[dev:mock] Using local Supabase at ${env.API_URL}`);
if (env.STUDIO_URL) console.log(`[dev:mock] Browse the data:  ${env.STUDIO_URL}`);
const inbox = env.MAILPIT_URL || env.INBUCKET_URL;
if (inbox) console.log(`[dev:mock] Emails sent:      ${inbox}`);
