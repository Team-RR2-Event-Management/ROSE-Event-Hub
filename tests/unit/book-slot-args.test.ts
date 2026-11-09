// W1-2, W2-1: tests for toBookSlotArgs().
import { describe, expect, it } from "vitest"

import { toBookSlotArgs } from "@/lib/booking/book-slot"
import type { BookingInput } from "@/lib/booking/schema"

// A booking that has already passed bookingSchema.
const booking: BookingInput = {
  slotId: "3f2b8c1e-5d4a-4b6e-9a7c-1d2e3f4a5b6c",
  firstName: "Siti Aminah",
  email: "siti@example.com",
  over18: true,
  privacyConsent: true,
  locale: "ms",
}

describe("toBookSlotArgs", () => {
  it("maps each booking field to its book_slot argument", () => {
    expect(toBookSlotArgs(booking)).toEqual({
      p_slot_id: booking.slotId,
      p_first_name: "Siti Aminah",
      p_email: "siti@example.com",
      p_is_18_plus: true,
      p_locale: "ms",
    })
  })

  it("passes the ref code as p_ref_code", () => {
    expect(toBookSlotArgs({ ...booking, refCode: "a1b2c3d4e5" }).p_ref_code).toBe("a1b2c3d4e5")
  })

  it("leaves p_ref_code out when there is no ref code", () => {
    expect(toBookSlotArgs(booking)).not.toHaveProperty("p_ref_code")
  })

  // p_leader_id is only for leaders booking for someone (L2-1), never the public form.
  it("never sets p_leader_id", () => {
    expect(toBookSlotArgs({ ...booking, refCode: "a1b2c3d4e5" })).not.toHaveProperty("p_leader_id")
  })
})
