// W2-1, W2-2, W2-6, S2-2/3/6, C5, C8: tests for the public booking action, with book_slot() faked.
import { beforeEach, describe, expect, it, vi } from "vitest"

import { initialBookingFormState } from "@/lib/booking/schema"

const rpc = vi.fn()
const refresh = vi.fn()

vi.mock("server-only", () => ({}))
vi.mock("next/cache", () => ({ refresh }))
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ rpc }) }))

const { bookPlace } = await import("@/lib/booking/actions")

const slotId = "3f2b8c1e-5d4a-4b6e-9a7c-1d2e3f4a5b6c"

// A filled-in form; pass a field as undefined to leave it out.
function form(overrides: Record<string, string | undefined> = {}): FormData {
  const fields: Record<string, string | undefined> = {
    slotId,
    firstName: "Aishah",
    email: "aishah@example.com",
    over18: "on",
    privacyConsent: "on",
    startedAt: String(Date.now() - 10_000), // the page was served 10 seconds ago
    ...overrides,
  }
  const data = new FormData()
  for (const [name, value] of Object.entries(fields)) if (value !== undefined) data.set(name, value)
  return data
}

beforeEach(() => {
  rpc.mockReset()
  refresh.mockReset()
  rpc.mockResolvedValue({
    data: [{ booking_id: "b1", reference: "ABC234", status: "booked", waitlist_position: null }],
    error: null,
  })
})

describe("bookPlace", () => {
  it("BK-ACT-01 books through book_slot and returns the reference", async () => {
    const state = await bookPlace("ms", initialBookingFormState, form())
    expect(rpc).toHaveBeenCalledWith("book_slot", {
      p_slot_id: slotId,
      p_first_name: "Aishah",
      p_email: "aishah@example.com",
      p_is_18_plus: true,
      p_locale: "ms",
    })
    expect(state).toEqual({
      error: null,
      result: { status: "booked", reference: "ABC234", waitlistPosition: null },
      values: {},
      attempt: 1,
    })
  })

  it("BK-ACT-02 returns the waiting-list position", async () => {
    rpc.mockResolvedValue({
      data: [{ booking_id: "b1", reference: "XYZ789", status: "waitlisted", waitlist_position: 3 }],
      error: null,
    })
    const state = await bookPlace("en", initialBookingFormState, form())
    expect(state.result).toEqual({ status: "waitlisted", reference: "XYZ789", waitlistPosition: 3 })
  })

  it.each<[string, Record<string, string | undefined>, string]>([
    ["over18 missing", { over18: undefined }, "must_be_18_plus"],
    ["consent missing", { privacyConsent: undefined }, "consent_required"],
    ["a bad email", { email: "not-an-email" }, "invalid_input"],
  ])("BK-ACT-03 refuses %s without calling book_slot", async (_, overrides, error) => {
    const state = await bookPlace("en", initialBookingFormState, form(overrides))
    expect(state.error).toBe(error)
    expect(state.result).toBeNull()
    expect(state.values.email).toBe(overrides.email ?? "aishah@example.com")
    expect(rpc).not.toHaveBeenCalled()
  })

  it("BK-ACT-04 shows already_booked from the database and counts the attempt", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "23505", message: "already_booked" } })
    const state = await bookPlace("en", { ...initialBookingFormState, attempt: 2 }, form())
    expect(state).toMatchObject({ error: "already_booked", result: null, attempt: 3 })
    expect(state.values).toMatchObject({ firstName: "Aishah", over18: "on", slotId })
  })

  it("BK-ACT-05 refreshes the page after a booking error so places left are re-read", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "23514", message: "slot_full" } })
    expect((await bookPlace("en", initialBookingFormState, form())).error).toBe("slot_full")
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it("BK-ACT-05b turns a thrown error into server_error", async () => {
    rpc.mockRejectedValue(new Error("network down"))
    expect((await bookPlace("en", initialBookingFormState, form())).error).toBe("server_error")
  })

  it("BK-ACT-06 books without credit when the ref code is broken, and lowercases a good one", async () => {
    await bookPlace("en", initialBookingFormState, form({ refCode: "<script>" }))
    expect(rpc.mock.calls[0][1]).not.toHaveProperty("p_ref_code")
    await bookPlace("en", initialBookingFormState, form({ refCode: "Siti01" }))
    expect(rpc.mock.calls[1][1]).toMatchObject({ p_ref_code: "siti01" })
  })

  // Bot check: a hidden "website" field people never see, and a minimum time to fill the form.
  it.each<[string, Record<string, string | undefined>]>([
    ["the hidden website field is filled in", { website: "http://spam.example" }],
    ["the form came back within 2 seconds", { startedAt: String(Date.now() - 1_000) }],
    ["the page time is missing", { startedAt: undefined }],
    ["the page time isn't a number", { startedAt: "soon" }],
  ])("BK-ACT-08 refuses as a bot when %s, without calling book_slot", async (_, overrides) => {
    const state = await bookPlace("en", initialBookingFormState, form(overrides))
    expect(state.error).toBe("bot_check")
    expect(state.values.firstName).toBe("Aishah")
    expect(rpc).not.toHaveBeenCalled()
  })

  it("BK-ACT-09 accepts an empty website field and a form filled in 2 seconds or more", async () => {
    const state = await bookPlace(
      "en",
      initialBookingFormState,
      form({ website: "", startedAt: String(Date.now() - 2_000) }),
    )
    expect(state.error).toBeNull()
    expect(rpc).toHaveBeenCalledTimes(1)
  })

  it("BK-ACT-07 falls back to English for an unknown locale", async () => {
    await bookPlace("fr", initialBookingFormState, form())
    expect(rpc.mock.calls[0][1]).toMatchObject({ p_locale: "en" })
  })
})
