// S2-2, S2-3, S2-6: the booking form's error names, and the mapping from book_slot() errors.

// The error names book_slot() raises (its exception message is exactly one of these).
const bookSlotErrors = [
  "slot_full",
  "slot_closed",
  "slot_started",
  "already_booked",
  "event_not_open",
  "must_be_18_plus",
  "slot_not_found",
] as const

type BookSlotError = (typeof bookSlotErrors)[number]

/** Every error the booking form can show. Each has a message in BookingForm.errors. */
export type BookingError =
  BookSlotError | "consent_required" | "invalid_input" | "bot_check" | "server_error"

/** Keeps a known book_slot() error name; anything else (or nothing) becomes server_error. */
export function toBookingError(error: { message?: string } | null | undefined): BookingError {
  const message = error?.message
  return bookSlotErrors.find((name) => name === message) ?? "server_error"
}
