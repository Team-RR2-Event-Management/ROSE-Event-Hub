// W1-1, W1-3, W2-2: tests for the public event reads, with Supabase replaced by a fake query builder.
import { beforeEach, describe, expect, it, vi } from "vitest"

// The fake builder records every chained call. The events query resolves to `eventsResult`;
// each bookings count query resolves to the count set for the slot it filters on.
let eventsResult: { data: unknown; error: unknown } = { data: [], error: null }
let slotCounts: Record<string, number> = {}
let countError: unknown = null
const eventCalls: [string, unknown[]][] = []
const countQueries: [string, unknown[]][][] = []

function builder(table: string): unknown {
  const calls: [string, unknown[]][] = []
  if (table === "events") eventCalls.push(...calls)
  else countQueries.push(calls)
  const chain: Record<string, unknown> = {}
  for (const name of ["select", "eq", "gte", "in", "order", "single"]) {
    chain[name] = (...args: unknown[]) => {
      calls.push([name, args])
      if (table === "events") eventCalls.push([name, args])
      return chain
    }
  }
  chain.then = (resolve: (value: unknown) => void) => {
    if (table === "events") return resolve(eventsResult)
    const slotId = calls.find(([name, args]) => name === "eq" && args[0] === "slot_id")?.[1][1]
    resolve({ data: null, count: slotCounts[slotId as string] ?? 0, error: countError })
  }
  return chain
}
const from = vi.fn((table: string) => builder(table))
const createAdminClient = vi.fn(() => ({ from }))

vi.mock("server-only", () => ({}))
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient }))

const { listUpcomingEvents, getPublicEvent } = await import("@/lib/booking/queries")

const eventId = "3f2b8c1e-5d4a-4b6e-9a7c-1d2e3f4a5b6c"
const now = new Date("2026-12-05T00:00:00Z")
const eventRow = {
  id: eventId,
  title: "Screening day",
  event_date: "2026-12-05",
  town: "Ipoh",
  description: "Free screening",
  location: "Dewan Orang Ramai",
  postcode: "30000",
  waitlist_enabled: true,
}
// A slot row starting `hour` o'clock UTC on 5 Dec, so 01:00 and later is after `now`.
const slot = (id: string, hour: number, extra: Record<string, unknown> = {}) => ({
  id,
  starts_at: `2026-12-05T${String(hour).padStart(2, "0")}:00:00+00:00`,
  ends_at: `2026-12-05T${String(hour + 1).padStart(2, "0")}:00:00+00:00`,
  capacity: 2,
  is_open: true,
  closed_by_staff: false,
  ...extra,
})

beforeEach(() => {
  eventsResult = { data: [], error: null }
  slotCounts = {}
  countError = null
  eventCalls.length = 0
  countQueries.length = 0
  from.mockClear()
  createAdminClient.mockClear()
})

describe("listUpcomingEvents", () => {
  it("BK-Q-01 reads published events from today on, soonest first, as camelCase", async () => {
    eventsResult = {
      data: [{ id: eventId, title: "Screening day", event_date: "2026-12-05", town: "Ipoh" }],
      error: null,
    }
    expect(await listUpcomingEvents("2026-11-12")).toEqual([
      { id: eventId, title: "Screening day", eventDate: "2026-12-05", town: "Ipoh" },
    ])
    expect(eventCalls).toContainEqual(["eq", ["status", "published"]])
    expect(eventCalls).toContainEqual(["gte", ["event_date", "2026-11-12"]])
    expect(eventCalls).toContainEqual(["order", ["event_date", { ascending: true }]])
  })

  it("BK-Q-01b throws on a database error", async () => {
    eventsResult = { data: null, error: { code: "500" } }
    await expect(listUpcomingEvents("2026-11-12")).rejects.toThrow("listUpcomingEvents failed")
  })
})

describe("getPublicEvent", () => {
  it("BK-Q-02 returns null for a non-uuid without touching the database", async () => {
    expect(await getPublicEvent("not-a-uuid", now)).toBeNull()
    expect(createAdminClient).not.toHaveBeenCalled()
  })

  it("BK-Q-03 returns null when no published event has that id", async () => {
    eventsResult = { data: null, error: { code: "PGRST116" } }
    expect(await getPublicEvent(eventId, now)).toBeNull()
    expect(eventCalls).toContainEqual(["eq", ["status", "published"]])
    expect(eventCalls).toContainEqual(["eq", ["id", eventId]])
  })

  it("BK-Q-04 keeps only bookable slots, with places left, sorted by start", async () => {
    eventsResult = {
      data: {
        ...eventRow,
        time_slots: [
          slot("b", 3, { capacity: 1, is_open: false }),
          slot("a", 2),
          slot("c", 4, { closed_by_staff: true }),
          slot("d", 0, { starts_at: "2026-12-04T23:00:00+00:00" }),
        ],
      },
      error: null,
    }
    slotCounts = { a: 1, b: 1 }

    const event = await getPublicEvent(eventId, now)
    expect(event).toMatchObject({
      id: eventId,
      title: "Screening day",
      eventDate: "2026-12-05",
      town: "Ipoh",
      description: "Free screening",
      location: "Dewan Orang Ramai",
      postcode: "30000",
      waitlistEnabled: true,
    })
    expect(event?.slots).toEqual([
      {
        id: "a",
        startsAt: "2026-12-05T02:00:00+00:00",
        endsAt: "2026-12-05T03:00:00+00:00",
        placesLeft: 1,
        isFull: false,
      },
      {
        id: "b",
        startsAt: "2026-12-05T03:00:00+00:00",
        endsAt: "2026-12-05T04:00:00+00:00",
        placesLeft: 0,
        isFull: true,
      },
    ])
  })

  // Counting in the database means no row limit applies (the API returns at most 1000 rows).
  it("BK-Q-05 counts each slot's active bookings in the database, reading no booking rows", async () => {
    eventsResult = { data: { ...eventRow, time_slots: [slot("a", 2), slot("b", 3)] }, error: null }
    await getPublicEvent(eventId, now)
    expect(countQueries).toHaveLength(2)
    for (const calls of countQueries) {
      expect(calls).toContainEqual(["select", ["id", { count: "exact", head: true }]])
      expect(calls).toContainEqual(["in", ["status", ["booked", "confirmed", "offered"]]])
    }
    expect(countQueries.map((calls) => calls.find(([name]) => name === "eq")?.[1])).toEqual([
      ["slot_id", "a"],
      ["slot_id", "b"],
    ])
  })

  it("BK-Q-05c places left stay right above 1000 bookings", async () => {
    eventsResult = {
      data: { ...eventRow, time_slots: [slot("a", 2, { capacity: 1500 })] },
      error: null,
    }
    slotCounts = { a: 1200 }
    expect((await getPublicEvent(eventId, now))?.slots[0].placesLeft).toBe(300)
  })

  it("BK-Q-05b skips the count queries when the event has no slots", async () => {
    eventsResult = { data: { ...eventRow, time_slots: [] }, error: null }
    expect((await getPublicEvent(eventId, now))?.slots).toEqual([])
    expect(from).not.toHaveBeenCalledWith("bookings")
  })

  it.each([
    [false, false],
    [true, true],
  ])(
    "BK-Q-07 when every slot is full, isBookable is %s with the waiting list %s",
    async (expected, waitlist) => {
      eventsResult = {
        data: {
          ...eventRow,
          waitlist_enabled: waitlist,
          time_slots: [slot("a", 2, { capacity: 1 })],
        },
        error: null,
      }
      slotCounts = { a: 1 }
      expect((await getPublicEvent(eventId, now))?.isBookable).toBe(expected)
    },
  )

  it("BK-Q-07b an event with a free slot is bookable even without a waiting list", async () => {
    eventsResult = {
      data: { ...eventRow, waitlist_enabled: false, time_slots: [slot("a", 2)] },
      error: null,
    }
    expect((await getPublicEvent(eventId, now))?.isBookable).toBe(true)
  })

  it("BK-Q-06 throws on any other database error", async () => {
    eventsResult = { data: null, error: { code: "500" } }
    await expect(getPublicEvent(eventId, now)).rejects.toThrow("getPublicEvent failed")
  })

  it("BK-Q-06b throws when a bookings count fails", async () => {
    eventsResult = { data: { ...eventRow, time_slots: [slot("a", 2)] }, error: null }
    countError = { code: "500" }
    await expect(getPublicEvent(eventId, now)).rejects.toThrow("getPublicEvent failed")
  })
})
