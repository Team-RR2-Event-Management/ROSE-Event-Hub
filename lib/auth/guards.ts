// C3: decides whether the visitor is signed-in staff. Every staff page and staff Server
// Action must call requireStaff() itself; a layout check alone isn't enough in Next 16.
import "server-only"

import type { Locale } from "next-intl"
import { io } from "next/cache"
import { cache } from "react"

import { redirect } from "@/i18n/navigation"
import { createClient } from "@/lib/supabase/server"

/** The signed-in staff member. */
export type StaffUser = { userId: string; email: string }

/**
 * Returns the signed-in staff member, or null. Verifies the login with getClaims(), then
 * checks profiles.role is "staff". Any error counts as "not staff". cache() runs it once per request.
 */
export const getStaff = cache(async (): Promise<StaffUser | null> => {
  // getClaims() reads the clock; io() stops Next prerendering this (Next 16 docs: io.md).
  await io()
  const supabase = await createClient()

  const { data } = await supabase.auth.getClaims()
  const userId = data?.claims.sub
  if (!userId) return null

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("role, email")
    .eq("id", userId)
    .single()
  if (error || profile?.role !== "staff") return null

  const email = profile.email ?? data.claims.email ?? ""
  return { userId, email }
})

/** For staff-only pages and actions: returns the staff member or redirects to the login page. */
export async function requireStaff(locale: Locale): Promise<StaffUser> {
  const staff = await getStaff()
  // `return` lets TypeScript know staff isn't null below (redirect throws).
  if (!staff) return redirect({ href: "/staff/login", locale })
  return staff
}
