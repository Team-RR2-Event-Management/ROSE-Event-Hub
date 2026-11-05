import "server-only"

import { createClient } from "@supabase/supabase-js"

import type { Database } from "./database.types"
import { getSupabaseUrl, requireEnv } from "./env"

// Uses the secret key, which bypasses RLS. Only for the public booking site
// (anon has no table access) and the booking functions (book_slot,
// cancel_booking, lookup_booking, use_action_token, offer_waitlist_place),
// which only this key may call. Always validate input and check the caller's
// role before using it.
export function createAdminClient() {
  return createClient<Database>(
    getSupabaseUrl(),
    requireEnv("SUPABASE_SECRET_KEY", process.env.SUPABASE_SECRET_KEY),
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    },
  )
}
