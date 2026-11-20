// W2-1, C5, C8: rules for the public booking form, checked before book_slot() is called.
import { z } from "zod"

import type { BookingError } from "./errors"

// Names: letters in any language, accents, spaces and ' . / - (e.g. "a/l"). Blocks < > ; and digits.
const namePattern = /^[\p{L}\p{M}' ./-]+$/u

// Leader ref codes: lowercase letters and digits, up to 32 characters.
const refCodePattern = /^[a-z0-9]{1,32}$/

// W1-2: optional ref code from a leader's ?ref= link. A broken code is dropped rather than
// failing the booking, so a bad link costs the leader the credit, never the woman her place.
const refCode = z.string().trim().toLowerCase().regex(refCodePattern).optional().catch(undefined)

/**
 * A booking from the public form (SCRUM-199 round 2 rules).
 * strictObject refuses unknown fields such as leaderId; both tick boxes must be exactly true.
 */
export const bookingSchema = z.strictObject({
  slotId: z.uuid(),
  firstName: z.string().trim().min(1).max(100).regex(namePattern),
  email: z.email().max(254),
  over18: z.literal(true),
  privacyConsent: z.literal(true),
  locale: z.enum(["en", "ms"]),
  refCode,
})

/** A booking that has passed bookingSchema. */
export type BookingInput = z.infer<typeof bookingSchema>

/** W2-6: what book_slot() gave back, shown on the confirmation screen. */
export type BookingResult = {
  status: "booked" | "waitlisted"
  reference: string
  waitlistPosition: number | null
}

/**
 * The booking form's state between submits (used with useActionState).
 * values re-fills the form after an error, because React resets it after every action.
 */
export type BookingFormState = {
  error: BookingError | null
  result: BookingResult | null
  values: Record<string, string>
  attempt: number
}

/** The state before the first submit. */
export const initialBookingFormState: BookingFormState = {
  error: null,
  result: null,
  values: {},
  attempt: 0,
}
