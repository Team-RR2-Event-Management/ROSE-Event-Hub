// C1: rules and form state for the staff sign-in form.
import { z } from "zod"

/**
 * Staff sign-in input. The email is trimmed and lowercased; the password is left exactly
 * as typed, because spaces are allowed in passwords.
 */
export const staffLoginSchema = z.strictObject({
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
  password: z.string().min(1).max(256),
})

/** A sign-in that has passed staffLoginSchema. */
export type StaffLoginInput = z.infer<typeof staffLoginSchema>

/** Why a sign-in failed. Each value is a message key under StaffLogin.errors. */
export type StaffLoginError =
  "invalid_input" | "invalid_credentials" | "not_staff" | "rate_limited" | "server_error"

/**
 * What the form gets back after a failed attempt: the error, the email to re-fill, and an
 * attempt counter (so a repeated error is announced again to screen readers).
 */
export type StaffLoginState = { error: StaffLoginError | null; email: string; attempt: number }

// Kept here because a "use server" file can only export async functions.
export const initialStaffLoginState: StaffLoginState = { error: null, email: "", attempt: 0 }
