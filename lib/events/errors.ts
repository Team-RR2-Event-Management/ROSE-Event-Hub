// S1, TS-2, TS-3: turns database errors from event and slot changes into message keys.

/** Every error the staff event screens can show. Each has a message under StaffEvents.errors. */
export type EventError =
  | "invalid_input"
  | "date_in_past"
  | "slot_in_past"
  | "slots_exceed_capacity"
  | "slot_has_bookings"
  | "no_slots"
  | "not_found"
  | "server_error"

/**
 * Maps a Supabase/Postgres error to an EventError, using the error code (and, for 23514,
 * the capacity trigger's own message, since other CHECK failures share that code).
 */
export function toEventError(error: { code?: string; message?: string } | null): EventError {
  if (error?.code === "23514" && error.message?.includes("exceed the event capacity")) {
    return "slots_exceed_capacity"
  }
  // 23503 = foreign key: bookings still point at this slot, so the database refuses the delete.
  if (error?.code === "23503") return "slot_has_bookings"
  // PGRST116 = .single() found no row.
  if (error?.code === "PGRST116") return "not_found"
  return "server_error"
}
