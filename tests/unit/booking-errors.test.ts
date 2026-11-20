// S2-2, S2-3, S2-6: tests for turning book_slot() errors into the form's error names.
import { describe, expect, it } from "vitest"

import { toBookingError } from "@/lib/booking/errors"

describe("toBookingError", () => {
  it.each([
    "slot_full",
    "slot_closed",
    "slot_started",
    "already_booked",
    "event_not_open",
    "must_be_18_plus",
    "slot_not_found",
  ])("BK-ERR-01 keeps the book_slot error name %s", (name) => {
    expect(toBookingError({ message: name })).toBe(name)
  })

  it.each([[{ message: "duplicate key value" }], [{}], [null], [undefined]])(
    "BK-ERR-02 turns anything else into server_error (%o)",
    (error) => {
      expect(toBookingError(error)).toBe("server_error")
    },
  )

  it("BK-ERR-03 matches names exactly, so a different case is a server_error", () => {
    expect(toBookingError({ message: "Slot_Full" })).toBe("server_error")
  })
})
