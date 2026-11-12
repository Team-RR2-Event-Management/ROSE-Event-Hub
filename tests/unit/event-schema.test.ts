// S1-1..3, TS-1, TS-3: tests for the event and slot form rules. Values are strings, as FormData gives them.
import { describe, expect, it } from "vitest"

import { eventSchema, slotSchema } from "@/lib/events/schema"

const goodEvent = {
  title: "Screening day, Kampung Baru",
  description: "Free self-swab HPV test.",
  location: "Dewan Orang Ramai, Jalan Raja Muda",
  town: "Kuala Lumpur",
  postcode: "50300",
  eventDate: "2026-12-05",
  capacity: "100",
}

const goodSlot = { startTime: "09:30", durationMinutes: "60", capacity: "20" }

const acceptsEvent = (input: unknown) => eventSchema.safeParse(input).success
const acceptsSlot = (input: unknown) => slotSchema.safeParse(input).success

describe("eventSchema", () => {
  it("EV-SCH-01 accepts a valid event, turning capacity into a number and a missing waitlist box into false", () => {
    const result = eventSchema.safeParse(goodEvent)
    expect(result.success).toBe(true)
    expect(result.data?.capacity).toBe(100)
    expect(result.data?.waitlistEnabled).toBe(false)
  })

  it("EV-SCH-02 reads a ticked waitlist box as true", () => {
    expect(
      eventSchema.safeParse({ ...goodEvent, waitlistEnabled: "on" }).data?.waitlistEnabled,
    ).toBe(true)
  })

  it("EV-SCH-03 turns a blank town and postcode into null", () => {
    const result = eventSchema.safeParse({ ...goodEvent, town: " ", postcode: "" })
    expect(result.data?.town).toBeNull()
    expect(result.data?.postcode).toBeNull()
  })

  it("EV-SCH-04 refuses a blank or 151-character title", () => {
    expect(acceptsEvent({ ...goodEvent, title: "   " })).toBe(false)
    expect(acceptsEvent({ ...goodEvent, title: "a".repeat(151) })).toBe(false)
  })

  it("EV-SCH-05 refuses a capacity that is 0, over 5000, not whole or blank", () => {
    for (const capacity of ["0", "5001", "2.5", ""]) {
      expect(acceptsEvent({ ...goodEvent, capacity })).toBe(false)
    }
  })

  it("EV-SCH-06 refuses a postcode with markup, and an extra field", () => {
    expect(acceptsEvent({ ...goodEvent, postcode: "<b>" })).toBe(false)
    expect(acceptsEvent({ ...goodEvent, status: "published" })).toBe(false)
  })

  it("EV-SCH-07 refuses a date that is not YYYY-MM-DD", () => {
    expect(acceptsEvent({ ...goodEvent, eventDate: "05/12/2026" })).toBe(false)
  })
})

describe("slotSchema", () => {
  it("EV-SCH-08 accepts a valid slot and refuses badly formed start times", () => {
    expect(slotSchema.safeParse(goodSlot).data).toEqual({
      startTime: "09:30",
      durationMinutes: 60,
      capacity: 20,
    })
    expect(acceptsSlot({ ...goodSlot, startTime: "24:00" })).toBe(false)
    expect(acceptsSlot({ ...goodSlot, startTime: "9:30" })).toBe(false)
  })

  it("EV-SCH-09 refuses a length under 10 or over 480 minutes, and a capacity of 0", () => {
    expect(acceptsSlot({ ...goodSlot, durationMinutes: "5" })).toBe(false)
    expect(acceptsSlot({ ...goodSlot, durationMinutes: "481" })).toBe(false)
    expect(acceptsSlot({ ...goodSlot, capacity: "0" })).toBe(false)
  })
})
