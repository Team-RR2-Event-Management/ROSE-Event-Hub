"use server"

// W2-1, W2-2, W2-6, S2-2/3/6, C5, C8: the public booking action. book_slot() does the locking,
// capacity and waiting-list work; this checks the form, calls it and maps its errors.
import { refresh } from "next/cache"

import { safeLocale } from "@/lib/i18n-locale"
// Admin client: book_slot() can only be called with the secret key, and the visitor isn't signed in.
import { createAdminClient } from "@/lib/supabase/admin"

import { toBookSlotArgs } from "./book-slot"
import { HONEYPOT_FIELD, looksLikeBot, STARTED_AT_FIELD } from "./bot-check"
import { toBookingError, type BookingError } from "./errors"
import { bookingSchema, type BookingFormState } from "./schema"

// Fields sent back to re-fill the form after an error (refCode comes from the page, not from here).
const formFields = ["slotId", "firstName", "email", "over18", "privacyConsent"] as const

// Reads one text field from the form (files and missing fields become undefined).
function field(formData: FormData, name: string): string | undefined {
  const value = formData.get(name)
  return typeof value === "string" ? value : undefined
}

/**
 * Books a place (used with useActionState). Returns the reference, or the waiting-list position,
 * for the confirmation screen; on failure returns the error and the typed values.
 */
export async function bookPlace(
  locale: string,
  prev: BookingFormState,
  formData: FormData,
): Promise<BookingFormState> {
  const values: Record<string, string> = {}
  for (const name of formFields) values[name] = field(formData, name) ?? ""
  const failed = (error: BookingError): BookingFormState => ({
    error,
    result: null,
    values,
    attempt: prev.attempt + 1,
  })

  // Bot check first, so bot traffic never reaches the database.
  const honeypot = field(formData, HONEYPOT_FIELD)
  if (looksLikeBot(honeypot, field(formData, STARTED_AT_FIELD), Date.now())) {
    return failed("bot_check")
  }

  // The tick boxes send "on" when ticked and nothing otherwise; each gets its own message.
  if (values.over18 !== "on") return failed("must_be_18_plus")
  if (values.privacyConsent !== "on") return failed("consent_required")

  const parsed = bookingSchema.safeParse({
    slotId: values.slotId,
    firstName: values.firstName,
    email: values.email,
    over18: true,
    privacyConsent: true,
    locale: safeLocale(locale),
    refCode: field(formData, "refCode"),
  })
  if (!parsed.success) return failed("invalid_input")

  try {
    const { data, error } = await createAdminClient().rpc("book_slot", toBookSlotArgs(parsed.data))
    const row = data?.[0]
    if (error || !row) {
      console.warn("bookPlace failed:", error?.code) // never log the form data
      refresh() // re-reads places left, e.g. when the slot filled up meanwhile
      return failed(toBookingError(error))
    }
    return {
      error: null,
      result: {
        status: row.status === "waitlisted" ? "waitlisted" : "booked",
        reference: row.reference,
        waitlistPosition: row.waitlist_position,
      },
      values: {},
      attempt: prev.attempt + 1,
    }
  } catch {
    return failed("server_error")
  }
}
