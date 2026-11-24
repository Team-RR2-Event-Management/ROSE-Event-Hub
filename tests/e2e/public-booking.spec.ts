// W1-1, W1-3, W2-1, W2-2, W2-6, C5, C8: browser tests for the public event list, event page and booking form.
import AxeBuilder from "@axe-core/playwright"
import { loadEnvConfig } from "@next/env"
import { expect, test, type Page } from "@playwright/test"
import { createClient } from "@supabase/supabase-js"

import { MIN_FILL_MS } from "@/lib/booking/bot-check"
import { toSlotTimes } from "@/lib/events/time"

// With CI's placeholder keys the database can't be reached, so event pages hit the outage message.
test.describe("public pages, database unreachable", () => {
  test.skip(!!process.env.E2E_STAFF_EMAIL, "only runs with the placeholder keys")

  test("PUB-E2E-08 an event page shows a friendly outage message with a retry button", async ({
    page,
  }) => {
    await page.goto("/en/e/00000000-0000-4000-8000-000000000000")
    await expect(
      page.getByRole("heading", { name: "Something went wrong on our side" }),
    ).toBeVisible()
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible()
    const results = await new AxeBuilder({ page }).analyze()
    expect(results.violations).toEqual([])
  })

  test("PUB-E2E-08b the outage message is in Malay on Malay pages", async ({ page }) => {
    await page.goto("/ms/e/00000000-0000-4000-8000-000000000000")
    await expect(page.getByRole("button", { name: "Cuba lagi" })).toBeVisible()
  })
})

test.describe("public pages, any database", () => {
  // A malformed id never reaches the database, so this works with CI's placeholder keys too.
  test("PUB-E2E-01 a malformed event id shows the not-found page", async ({ page }) => {
    await page.goto("/en/e/not-a-uuid")
    await expect(page.getByText("Page not found")).toBeVisible()
  })

  // With CI's placeholder keys the list can't load; the page must still render, never crash.
  test("PUB-E2E-02 the home page shows the event list or a load message, accessibly", async ({
    page,
  }) => {
    await page.goto("/en")
    await expect(page.getByRole("heading", { name: "ROSE Event Hub" })).toBeVisible()
    await expect(
      page
        .getByRole("heading", { name: "Upcoming health screening events" })
        .or(page.getByText("Events can't be loaded right now. Please try again later.")),
    ).toBeVisible()
    const results = await new AxeBuilder({ page }).analyze()
    expect(results.violations).toEqual([])
  })

  test("PUB-E2E-03 the Malay home page is in Malay", async ({ page }) => {
    await page.goto("/ms")
    await expect(
      page
        .getByRole("heading", { name: "Acara saringan kesihatan akan datang" })
        .or(page.getByText("Acara tidak dapat dimuatkan sekarang. Sila cuba lagi nanti.")),
    ).toBeVisible()
  })
})

// Real flow against Supabase: runs only when E2E_STAFF_EMAIL is set, which is what switches the
// test server to .env.local's real keys. It creates one published test event and deletes it afterwards.
test.describe("real public booking flow", () => {
  test.skip(!process.env.E2E_STAFF_EMAIL, "set E2E_STAFF_EMAIL to run against the real database")
  test.describe.configure({ mode: "serial" }) // each test builds on the bookings made before it

  let eventId = ""
  const stamp = Date.now()

  // The admin client, with the secret key from .env.local.
  function admin() {
    loadEnvConfig(process.cwd())
    return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
      auth: { persistSession: false },
    })
  }

  // One published event 30 days ahead, waiting list on, with a single 09:00 slot for 1 person.
  test.beforeAll(async () => {
    const date = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    const db = admin()
    const { data: event, error } = await db
      .from("events")
      .insert({
        title: `E2E public event ${stamp}`,
        description: "",
        location: "Dewan Orang Ramai",
        event_date: date,
        capacity: 2,
        waitlist_enabled: true,
        status: "published",
      })
      .select("id")
      .single()
    if (error) throw new Error(`seeding the event failed: ${error.code}`)
    eventId = event.id
    const { startsAt, endsAt } = toSlotTimes(date, "09:00", 60)
    const { error: slotError } = await db
      .from("time_slots")
      .insert({ event_id: eventId, starts_at: startsAt, ends_at: endsAt, capacity: 1 })
    if (slotError) throw new Error(`seeding the slot failed: ${slotError.code}`)
  })

  // Removes the test bookings, then the event (its slot goes with it). Fails loudly if either fails.
  test.afterAll(async () => {
    if (!eventId) return
    const db = admin()
    const { error: bookingsError } = await db.from("bookings").delete().eq("event_id", eventId)
    if (bookingsError) throw new Error(`cleaning up bookings failed: ${bookingsError.code}`)
    const { error: eventError } = await db.from("events").delete().eq("id", eventId)
    if (eventError) throw new Error(`cleaning up the event failed: ${eventError.code}`)
  })

  // Fills in the form for the only slot; ticks the 18+ box unless told not to. Then waits out the
  // bot check's minimum fill time, which a script would otherwise beat (a person never does).
  async function fillForm(page: Page, email: string, { over18 = true, wait = true } = {}) {
    await page.getByRole("radio").check()
    // exact: the consent label also mentions "first name and email".
    await page.getByLabel("First name", { exact: true }).fill("Tester") // names can't contain digits
    await page.getByLabel("Email", { exact: true }).fill(email)
    if (over18) await page.getByRole("checkbox", { name: "I am 18 or over" }).click()
    await page.getByRole("checkbox", { name: /I agree to ROSE keeping/ }).click()
    if (wait) await page.waitForTimeout(MIN_FILL_MS)
  }

  test("PUB-E2E-01b a well-formed id with no published event shows the not-found page", async ({
    page,
  }) => {
    await page.goto("/en/e/00000000-0000-4000-8000-000000000000")
    await expect(page.getByText("Page not found")).toBeVisible()
  })

  test("PUB-E2E-04 books a place, shows the reference, and refuses the same email twice", async ({
    page,
  }) => {
    await page.goto(`/en/e/${eventId}?ref=nosuchcode`)
    await expect(page.getByText("1 place left")).toBeVisible()
    // >>> Generated by Claude Code (20 Nov 2026): Resend test address instead of example.com, because
    // bookings now trigger a real email send, and only @resend.dev test addresses can receive it
    await fillForm(page, `delivered+e2e-${stamp}@resend.dev`)
    // <<< End generated by Claude Code
    await page.getByRole("button", { name: "Book my place" }).click()

    await expect(page.getByRole("heading", { name: "You're booked" })).toBeVisible()
    // A status (not an alert): focus moves to the heading, so it is read out once.
    await expect(page.getByRole("status")).toContainText("You're booked")
    await expect(page.getByRole("heading", { name: "You're booked" })).toBeFocused()
    // The reference alphabet leaves out I, L, O, 0 and 1, which are easy to misread.
    await expect(page.getByText(/Your booking reference is [A-HJKMNP-Z2-9]{6}\./)).toBeVisible()
    const results = await new AxeBuilder({ page }).analyze()
    expect(
      results.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? "")),
    ).toEqual([])

    await page.reload()
    // >>> Generated by Claude Code (20 Nov 2026): Resend test address instead of example.com, because
    // bookings now trigger a real email send, and only @resend.dev test addresses can receive it
    await fillForm(page, `delivered+e2e-${stamp}@resend.dev`)
    // <<< End generated by Claude Code
    await page.getByRole("button", { name: "Book my place" }).click()
    await expect(page.getByText("This email already has a booking for this event.")).toBeVisible()
  })

  test("PUB-E2E-05 a full slot offers the waiting list and gives a position", async ({ page }) => {
    await page.goto(`/en/e/${eventId}`)
    await expect(page.getByText("Full – join the waiting list")).toBeVisible()
    // >>> Generated by Claude Code (20 Nov 2026): Resend test address instead of example.com, because
    // bookings now trigger a real email send, and only @resend.dev test addresses can receive it
    await fillForm(page, `delivered+e2e-${stamp}-2@resend.dev`)
    // <<< End generated by Claude Code
    await page.getByRole("button", { name: "Book my place" }).click()
    await expect(page.getByRole("heading", { name: "You're on the waiting list" })).toBeVisible()
    // Worded as a number, not a place in a queue: staff choose who gets a place (Release 1).
    await expect(page.getByText(/Your waiting-list number is 1\./)).toBeVisible()
  })

  // The browser's own required-field check is switched off, so this tests the server's check.
  test("PUB-E2E-06 the server refuses a booking without the 18+ tick", async ({ page }) => {
    await page.goto(`/en/e/${eventId}`)
    await page.locator("form").evaluate((form: HTMLFormElement) => (form.noValidate = true))
    // >>> Generated by Claude Code (20 Nov 2026): Resend test address instead of example.com, because
    // bookings now trigger a real email send, and only @resend.dev test addresses can receive it
    await fillForm(page, `delivered+e2e-${stamp}-3@resend.dev`, { over18: false })
    // <<< End generated by Claude Code
    await page.getByRole("button", { name: "Book my place" }).click()
    await expect(page.getByText("You must be 18 or over to book.")).toBeVisible()
    // Screen readers hear the error when they reach the 18+ box, which is marked invalid.
    const over18 = page.getByRole("checkbox", { name: "I am 18 or over" })
    await expect(over18).toHaveAccessibleDescription("You must be 18 or over to book.")
    await expect(over18).toHaveAttribute("aria-invalid", "true")
  })

  test("PUB-E2E-07 a form sent back faster than a person could fill it is refused", async ({
    page,
  }) => {
    await page.goto(`/en/e/${eventId}`)
    // >>> Generated by Claude Code (20 Nov 2026): Resend test address instead of example.com, because
    // bookings now trigger a real email send, and only @resend.dev test addresses can receive it
    await fillForm(page, `delivered+e2e-${stamp}-4@resend.dev`, { wait: false })
    // <<< End generated by Claude Code
    await page.getByRole("button", { name: "Book my place" }).click()
    await expect(
      page.getByText("Sorry, we couldn't accept that. Please wait a few seconds and try again."),
    ).toBeVisible()
  })
})
