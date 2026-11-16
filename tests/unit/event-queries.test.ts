// S1-4, TS-2: tests for the staff event reads, with Supabase replaced by a fake query builder.
import { beforeEach, describe, expect, it, vi } from "vitest"

// The fake builder records every chained call and resolves to `result` when awaited.
let result: { data: unknown; error: unknown } = { data: null, error: null }
const calls: [string, unknown[]][] = []
function builder(): unknown {
  const chain: Record<string, unknown> = {}
  for (const name of ["select", "eq", "order", "single"]) {
    chain[name] = (...args: unknown[]) => {
      calls.push([name, args])
      return chain
    }
  }
  chain.then = (resolve: (value: unknown) => void) => resolve(result)
  return chain
}
const from = vi.fn(() => builder())

vi.mock("server-only", () => ({}))
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ from }) }))

const { listEvents, getEventWithSlots } = await import("@/lib/events/queries")

const eventId = "3f2b8c1e-5d4a-4b6e-9a7c-1d2e3f4a5b6c"
const eventRow = {
  id: eventId,
  title: "Screening day",
  event_date: "2026-12-05",
  town: "Ipoh",
  status: "draft",
  capacity: 100,
}

beforeEach(() => {
  result = { data: null, error: null }
  calls.length = 0
  from.mockClear()
})

describe("listEvents", () => {
  it("EV-Q-01 maps rows to EventSummary, newest date first", async () => {
    result = { data: [eventRow], error: null }
    expect(await listEvents()).toEqual([
      {
        id: eventId,
        title: "Screening day",
        eventDate: "2026-12-05",
        town: "Ipoh",
        status: "draft",
        capacity: 100,
      },
    ])
    expect(from).toHaveBeenCalledWith("events")
    expect(calls).toContainEqual(["order", ["event_date", { ascending: false }]])
  })
})

describe("getEventWithSlots", () => {
  it("EV-Q-02 returns null when the event is missing, and for a non-uuid id without querying", async () => {
    result = { data: null, error: { code: "PGRST116" } }
    expect(await getEventWithSlots(eventId)).toBeNull()
    from.mockClear()
    expect(await getEventWithSlots("not-a-uuid")).toBeNull()
    expect(from).not.toHaveBeenCalled()
  })

  // bookingCount counts every booking row, because the database refuses to delete a slot with any.
  it("EV-Q-03 maps slots with their booking counts, sorted by start time", async () => {
    result = {
      data: {
        ...eventRow,
        description: "",
        location: "Dewan",
        postcode: null,
        waitlist_enabled: true,
        time_slots: [
          {
            id: "s2",
            starts_at: "2026-12-05T03:00:00+00:00",
            ends_at: "2026-12-05T04:00:00+00:00",
            capacity: 10,
            is_open: true,
            closed_by_staff: false,
            bookings: [{ count: 0 }],
          },
          {
            id: "s1",
            starts_at: "2026-12-05T01:00:00+00:00",
            ends_at: "2026-12-05T02:00:00+00:00",
            capacity: 6,
            is_open: false,
            closed_by_staff: true,
            bookings: [{ count: 2 }],
          },
        ],
      },
      error: null,
    }
    const event = await getEventWithSlots(eventId)
    expect(event?.waitlistEnabled).toBe(true)
    expect(event?.slots.map((slot) => slot.id)).toEqual(["s1", "s2"])
    expect(event?.slots[0]).toEqual({
      id: "s1",
      startsAt: "2026-12-05T01:00:00+00:00",
      endsAt: "2026-12-05T02:00:00+00:00",
      capacity: 6,
      isOpen: false,
      closedByStaff: true,
      bookingCount: 2,
    })
    expect(calls).toContainEqual(["eq", ["id", eventId]])
  })

  it("EV-Q-04 throws on any other database error", async () => {
    result = { data: null, error: { code: "57014", message: "timeout" } }
    await expect(getEventWithSlots(eventId)).rejects.toThrow()
    await expect(listEvents()).rejects.toThrow()
  })
})
