// TS-2, TS-3: tests for turning database errors into message keys.
import { describe, expect, it } from "vitest"

import { toEventError } from "@/lib/events/errors"

describe("toEventError", () => {
  it("EV-ERR-01 maps the slot-capacity trigger error to slots_exceed_capacity", () => {
    expect(
      toEventError({
        code: "23514",
        message: "Slot capacities (120) exceed the event capacity (100)",
      }),
    ).toBe("slots_exceed_capacity")
  })

  it("EV-ERR-02 maps a foreign-key error (slot still has bookings) to slot_has_bookings", () => {
    expect(toEventError({ code: "23503" })).toBe("slot_has_bookings")
  })

  it("EV-ERR-03 maps 'no row found' to not_found", () => {
    expect(toEventError({ code: "PGRST116" })).toBe("not_found")
  })

  // Only the trigger's own message means "over capacity"; other check failures are unexpected.
  it("EV-ERR-04 maps any other check failure to server_error", () => {
    expect(toEventError({ code: "23514", message: "new row violates check constraint" })).toBe(
      "server_error",
    )
  })

  it("EV-ERR-05 maps a missing or empty error to server_error", () => {
    expect(toEventError(null)).toBe("server_error")
    expect(toEventError({})).toBe("server_error")
  })
})
