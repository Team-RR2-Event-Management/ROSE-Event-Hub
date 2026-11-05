import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"

import type { Database } from "./database.types"
import { getSupabasePublishableKey, getSupabaseUrl } from "./env"

// Refreshes the Auth session on every request and passes the new cookies to
// both Server Components (request) and the browser (response).
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient<Database>(getSupabaseUrl(), getSupabasePublishableKey(), {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        supabaseResponse = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options),
        )
        // Stops CDNs caching a response that carries someone's session.
        Object.entries(headers).forEach(([key, value]) => supabaseResponse.headers.set(key, value))
      },
    },
  })

  // Don't put code between createServerClient and getClaims(): it can sign users out at random.
  // getClaims() verifies the token; never trust getSession() on the server.
  const { data } = await supabase.auth.getClaims()

  // Always return supabaseResponse, or copy it onto another response with
  // copySessionToResponse, or the refreshed session is lost.
  return { response: supabaseResponse, claims: data?.claims ?? null }
}

const CACHE_HEADERS = ["cache-control", "expires", "pragma"]

// Moves the refreshed session cookies and no-cache headers onto another
// response, e.g. next-intl's locale redirect or rewrite.
export function copySessionToResponse(from: NextResponse, to: NextResponse) {
  from.cookies.getAll().forEach((cookie) => to.cookies.set(cookie))
  for (const header of CACHE_HEADERS) {
    const value = from.headers.get(header)
    if (value) to.headers.set(header, value)
  }
  return to
}
