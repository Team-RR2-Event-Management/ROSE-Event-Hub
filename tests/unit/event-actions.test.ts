// S1-1..3, S2-1, S2-5, TS-1..3: tests for the staff event and slot Server Actions,
// with Supabase, the staff check, refresh and redirect replaced by fakes.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { initialEventFormState, initialSlotFormState } from "@/lib/events/schema"

// Fake Supabase: every query records its table and chained calls, and resolves to the
// next entry in `results` (or to "no error" when the queue is empty).
const results: { data?: unknown; error?: unknown; count?: number }[] = []
const queries: { table: string; calls: [string, unknown[]][] }[] = []
function from(table: string) {
  const query = { table, calls: [] as [string, unknown[]][] }
  queries.push(query)
  const chain: Record<string, unknown> = {}
  for (const name of ["select", "insert", "update", "delete", "eq", "single"]) {
    chain[name] = (...args: unknown[]) => {
      query.calls.push([name, args])
      return chain
    }
  }
  chain.then = (resolve: (value: unknown) => void) =>
    resolve(results.shift() ?? { data: null, error: null })
  return chain
}
const callsOf = (table: string) => queries.filter((q) => q.table === table).flatMap((q) => q.calls)

const requireStaff = vi.fn()
const refresh = vi.fn()

vi.mock("server-only", () => ({}))
vi.mock("next/cache", () => ({ refresh: () => refresh() }))
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ from }) }))
vi.mock("@/lib/auth/guards", () => ({ requireStaff: (locale: string) => requireStaff(locale) }))
// The real redirect throws; this fake throws a readable message instead.
vi.mock("@/i18n/navigation", () => ({
  redirect: (args: unknown) => {
    throw new Error("REDIRECT:" + JSON.stringify(args))
  },
}))

const { createEvent, addSlot, publishEvent, setSlotClosed, deleteSlot } =
  await import("@/lib/events/actions")

const eventId = "3f2b8c1e-5d4a-4b6e-9a7c-1d2e3f4a5b6c"
const slotId = "9a1b2c3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d"

// Builds the FormData a browser would send.
function form(fields: Record<string, string>): FormData {
  const data = new FormData()
  for (const [name, value] of Object.entries(fields)) data.set(name, value)
  return data
}
const goodEvent = {
  title: "Screening day",
  description: "",
  location: "Dewan Orang Ramai",
  town: "Ipoh",
  postcode: "30000",
  eventDate: "2026-12-05",
  capacity: "10",
  waitlistEnabled: "on",
}
const goodSlot = { startTime: "09:00", durationMinutes: "60", capacity: "6" }

beforeEach(() => {
  // 10:00 on 9 Nov 2026 in Malaysia. Only Date is faked, so awaits still run.
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date("2026-11-09T02:00:00Z"))
  results.length = 0
  queries.length = 0
  requireStaff.mockReset()
  requireStaff.mockResolvedValue({ userId: "staff-1", email: "s@rose.org" })
  refresh.mockReset()
})
afterEach(() => {
  vi.useRealTimers()
})

describe("createEvent", () => {
  it("EV-ACT-01 checks for staff before anything else, and saves nothing if that fails", async () => {
    requireStaff.mockRejectedValue(new Error("REDIRECT:login"))
    await expect(createEvent("en", initialEventFormState, form(goodEvent))).rejects.toThrow(
      "REDIRECT:login",
    )
    expect(queries).toHaveLength(0)
  })

  it("EV-ACT-02 saves a valid event as a draft and opens its page", async () => {
    results.push({ data: { id: eventId }, error: null })
    await expect(createEvent("en", initialEventFormState, form(goodEvent))).rejects.toThrow(
      `REDIRECT:{"href":"/staff/events/${eventId}","locale":"en"}`,
    )
    const insert = callsOf("events").find(([name]) => name === "insert")
    expect(insert?.[1][0]).toEqual({
      title: "Screening day",
      description: "",
      location: "Dewan Orang Ramai",
      town: "Ipoh",
      postcode: "30000",
      event_date: "2026-12-05",
      capacity: 10,
      waitlist_enabled: true,
      status: "draft",
      created_by: "staff-1",
    })
  })

  it("EV-ACT-03 returns invalid_input with the typed values kept, and saves nothing", async () => {
    const state = await createEvent(
      "en",
      initialEventFormState,
      form({ ...goodEvent, capacity: "0" }),
    )
    expect(state.error).toBe("invalid_input")
    expect(state.values.title).toBe("Screening day")
    expect(state.attempt).toBe(1)
    expect(queries).toHaveLength(0)
  })

  it("EV-ACT-04 falls back to English for an unknown locale", async () => {
    results.push({ data: { id: eventId }, error: null })
    await expect(createEvent("fr", initialEventFormState, form(goodEvent))).rejects.toThrow(
      '"locale":"en"',
    )
    expect(requireStaff).toHaveBeenCalledWith("en")
  })

  it("EV-ACT-05 refuses a date before today in Malaysia", async () => {
    const state = await createEvent(
      "en",
      initialEventFormState,
      form({ ...goodEvent, eventDate: "2026-11-08" }),
    )
    expect(state.error).toBe("date_in_past")
    expect(queries).toHaveLength(0)
  })
})

describe("addSlot", () => {
  it("EV-ACT-06 adds a slot in Malaysia time, refreshes the page and clears the form", async () => {
    results.push({ data: { event_date: "2026-12-05" }, error: null }, { error: null })
    const state = await addSlot("en", eventId, initialSlotFormState, form(goodSlot))
    expect(state).toEqual({ error: null, values: {}, attempt: 1 })
    expect(callsOf("time_slots")).toContainEqual([
      "insert",
      [
        {
          event_id: eventId,
          starts_at: "2026-12-05T01:00:00.000Z",
          ends_at: "2026-12-05T02:00:00.000Z",
          capacity: 6,
        },
      ],
    ])
    expect(refresh).toHaveBeenCalled()
  })

  it("EV-ACT-07 returns invalid_input for a bad slot and saves nothing", async () => {
    const state = await addSlot(
      "en",
      eventId,
      initialSlotFormState,
      form({ ...goodSlot, startTime: "25:00" }),
    )
    expect(state.error).toBe("invalid_input")
    expect(queries).toHaveLength(0)
  })

  it("EV-ACT-08 shows slots_exceed_capacity when the database trigger refuses the limit", async () => {
    results.push(
      { data: { event_date: "2026-12-05" }, error: null },
      { error: { code: "23514", message: "Slot capacities (12) exceed the event capacity (10)" } },
    )
    const state = await addSlot("en", eventId, initialSlotFormState, form(goodSlot))
    expect(state).toEqual({ error: "slots_exceed_capacity", values: goodSlot, attempt: 1 })
    expect(refresh).not.toHaveBeenCalled()
  })

  it("EV-ACT-09 refuses a slot that has already started today", async () => {
    results.push({ data: { event_date: "2026-11-09" }, error: null })
    const state = await addSlot("en", eventId, initialSlotFormState, form(goodSlot))
    expect(state.error).toBe("slot_in_past")
    expect(callsOf("time_slots")).toHaveLength(0)
  })
})

describe("publish, close and delete", () => {
  it("EV-ACT-10 refuses to publish an event with no slots, and publishes only drafts", async () => {
    results.push({ count: 0, error: null })
    await expect(publishEvent("en", eventId)).rejects.toThrow(
      `/staff/events/${eventId}?error=no_slots`,
    )
    expect(callsOf("events")).toHaveLength(0)

    results.push({ count: 2, error: null }, { error: null })
    await expect(publishEvent("en", eventId)).rejects.toThrow(
      `REDIRECT:{"href":"/staff/events/${eventId}","locale":"en"}`,
    )
    const calls = callsOf("events")
    expect(calls).toContainEqual(["update", [{ status: "published" }]])
    expect(calls).toContainEqual(["eq", ["status", "draft"]])
  })

  it("EV-ACT-11 explains that a slot with bookings can't be deleted", async () => {
    results.push({ error: { code: "23503" } })
    await expect(deleteSlot("en", eventId, slotId)).rejects.toThrow(
      `/staff/events/${eventId}?error=slot_has_bookings`,
    )
  })

  // Filtering on event_id too stops a slot being changed through another event's page.
  it("EV-ACT-12 close and delete filter on both the slot id and the event id", async () => {
    await expect(setSlotClosed("en", eventId, slotId, true)).rejects.toThrow("REDIRECT")
    await expect(deleteSlot("en", eventId, slotId)).rejects.toThrow("REDIRECT")
    const calls = callsOf("time_slots")
    expect(calls).toContainEqual(["update", [{ closed_by_staff: true }]])
    expect(calls).toContainEqual(["delete", []])
    expect(calls.filter(([name, args]) => name === "eq" && args[0] === "id")).toHaveLength(2)
    expect(calls.filter(([name, args]) => name === "eq" && args[0] === "event_id")).toHaveLength(2)
  })

  it("EV-ACT-13 sends a bad event or slot id back to the list without querying", async () => {
    const toList = 'REDIRECT:{"href":"/staff/events","locale":"en"}'
    await expect(publishEvent("en", "x")).rejects.toThrow(toList)
    await expect(deleteSlot("en", eventId, "x")).rejects.toThrow(toList)
    await expect(setSlotClosed("en", "x", slotId, true)).rejects.toThrow(toList)
    await expect(addSlot("en", "x", initialSlotFormState, form(goodSlot))).rejects.toThrow(toList)
    expect(queries).toHaveLength(0)
  })
})

// Every action must check for staff before looking at its input or touching the database.
describe("staff check comes first", () => {
  const actions: [string, () => Promise<unknown>][] = [
    ["createEvent", () => createEvent("en", initialEventFormState, form(goodEvent))],
    ["addSlot", () => addSlot("x", "x", initialSlotFormState, form(goodSlot))],
    ["publishEvent", () => publishEvent("x", "x")],
    ["setSlotClosed", () => setSlotClosed("x", "x", "x", true)],
    ["deleteSlot", () => deleteSlot("x", "x", "x")],
  ]

  it.each(actions)(
    "EV-ACT-15 %s stops at the staff check, before the id check or any query",
    async (_name, run) => {
      requireStaff.mockRejectedValue(new Error("REDIRECT:login"))
      await expect(run()).rejects.toThrow("REDIRECT:login")
      expect(queries).toHaveLength(0)
    },
  )
})
