"use server"

// C1: staff sign-in and sign-out Server Actions, using the cookie client so Supabase sets the login cookie.
import { hasLocale } from "next-intl"

import { redirect } from "@/i18n/navigation"
import { routing } from "@/i18n/routing"
import { createClient } from "@/lib/supabase/server"

import { staffLoginSchema, type StaffLoginError, type StaffLoginState } from "./schema"

// The bound locale comes back from the browser, so only trust "en" or "ms".
function safeLocale(locale: string) {
  return hasLocale(routing.locales, locale) ? locale : routing.defaultLocale
}

// Maps a Supabase error to one of our message keys, using error.code / status.
function toLoginError(error: { code?: string; status?: number }): StaffLoginError {
  if (error.status === 429 || error.code === "over_request_rate_limit") return "rate_limited"
  if (error.code === "invalid_credentials" || error.status === 400) return "invalid_credentials"
  return "server_error"
}

/**
 * Signs staff in (used with useActionState). Checks the input, signs in with Supabase, then
 * confirms profiles.role is "staff" (anyone else is signed straight back out).
 * Returns an error state on failure, or redirects to /{locale}/staff on success.
 */
export async function signInStaff(
  locale: string,
  prev: StaffLoginState,
  formData: FormData,
): Promise<StaffLoginState> {
  const lang = safeLocale(locale)
  const typedEmail = String(formData.get("email") ?? "")
  const attempt = prev.attempt + 1

  const parsed = staffLoginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  })
  if (!parsed.success) return { error: "invalid_input", email: typedEmail, attempt }

  const supabase = await createClient()

  // Supabase returns errors rather than throwing; try/catch is just a safety net.
  // redirect() must stay outside it, because redirect works by throwing.
  let failure: StaffLoginError | null = null
  try {
    const { data, error } = await supabase.auth.signInWithPassword(parsed.data)
    if (error || !data.user) {
      failure = error ? toLoginError(error) : "server_error"
      console.warn("staff sign-in failed:", error?.code ?? error?.status) // never log credentials
    } else {
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", data.user.id)
        .single()
      if (profileError || profile?.role !== "staff") {
        await supabase.auth.signOut({ scope: "local" })
        failure = profileError ? "server_error" : "not_staff"
      }
    }
  } catch {
    failure = "server_error"
  }

  if (failure) return { error: failure, email: parsed.data.email, attempt }
  return redirect({ href: "/staff", locale: lang })
}

/** Signs out this device only (Supabase's default would sign out every device), then goes to the login page. */
export async function signOutStaff(locale: string): Promise<never> {
  const supabase = await createClient()
  const { error } = await supabase.auth.signOut({ scope: "local" })
  if (error) console.warn("staff sign-out failed:", error.code)
  return redirect({ href: "/staff/login", locale: safeLocale(locale) })
}
