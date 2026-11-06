import { createBrowserClient } from "@supabase/ssr"

import type { Database } from "./database.types"
import { getSupabasePublishableKey, getSupabaseUrl } from "./env"

// For Client Components. Uses the signed-in user's session, so RLS applies.
export function createClient() {
  return createBrowserClient<Database>(getSupabaseUrl(), getSupabasePublishableKey())
}
