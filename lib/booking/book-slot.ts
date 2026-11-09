// W1-2, W2-1: turns a checked booking into the arguments for the database's book_slot().
import type { Database } from "@/lib/supabase/database.types"

import type { BookingInput } from "./schema"

/** book_slot()'s arguments, from the generated database types. */
export type BookSlotArgs = Database["public"]["Functions"]["book_slot"]["Args"]

/**
 * Maps a checked booking to book_slot() arguments. The ref code is only sent when present,
 * and p_leader_id is never set here (that's only for leaders booking for someone, L2-1).
 */
export function toBookSlotArgs(booking: BookingInput): BookSlotArgs {
  return {
    p_slot_id: booking.slotId,
    p_first_name: booking.firstName,
    p_email: booking.email,
    p_is_18_plus: booking.over18,
    p_locale: booking.locale,
    ...(booking.refCode ? { p_ref_code: booking.refCode } : {}),
  }
}
