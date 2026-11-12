// S1, TS-1: tests for the Malaysia-time helpers. Results must not depend on the server's time zone.
import { describe, expect, it } from "vitest"

import { formatEventDate, formatSlotRange, todayInEventZone, toSlotTimes } from "@/lib/events/time"

describe("event time helpers", () => {
  it("EV-TIME-01 turns a Malaysia start time and length into UTC times", () => {
    expect(toSlotTimes("2026-12-05", "09:30", 60)).toEqual({
      startsAt: "2026-12-05T01:30:00.000Z",
      endsAt: "2026-12-05T02:30:00.000Z",
    })
  })

  it("EV-TIME-02 lets a late slot end after midnight", () => {
    expect(toSlotTimes("2026-12-05", "23:30", 60).endsAt).toBe("2026-12-05T16:30:00.000Z")
  })

  it("EV-TIME-03 gives today's date in Malaysia, not in UTC", () => {
    expect(todayInEventZone(new Date("2026-12-04T17:00:00Z"))).toBe("2026-12-05")
  })

  it("EV-TIME-04 shows a slot in Malaysia time", () => {
    const text = formatSlotRange("2026-12-05T01:30:00.000Z", "2026-12-05T02:30:00.000Z", "en")
    expect(text).toContain("09:30")
    expect(text).toContain("10:30")
  })

  it("EV-TIME-05 shows the event date without shifting the day", () => {
    const text = formatEventDate("2026-12-05", "en")
    expect(text).toContain("5")
    expect(text).toContain("Dec")
    expect(text).toContain("2026")
    expect(text).not.toContain("4 Dec")
  })
})
