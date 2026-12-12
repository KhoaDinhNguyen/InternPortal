import { dbError, type Result } from "./db";
import { supabaseClient } from "./supabaseClient";

/**
 * Admin only: the full bank account number behind "Reveal". The server decrypts it from
 * Vault and logs who looked first (`payment_access_log`).
 */
async function revealAccountNumber(userId: string): Promise<Result<string | null>> {
  const { data, error } = await supabaseClient.rpc("reveal_account_number", { p_user: userId });
  if (error) return { data: null, error: dbError(error) };
  return { data, error: null };
}

export const paymentsApi = { revealAccountNumber };
