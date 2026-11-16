// S1-1..4, S2-1, TS-1..3: browser tests for the staff events pages.
import AxeBuilder from "@axe-core/playwright"
import { loadEnvConfig } from "@next/env"
import { expect, test } from "@playwright/test"
import { createClient } from "@supabase/supabase-js"

test.describe("staff events pages, signed out", () => {
  // Checks the final URL, not the status code, because the redirect streams in.
  test("EVENTS-E2E-01 sends signed-out visitors to the login page in their language", async ({
    page,
  }) => {
    await page.goto("/ms/staff/events")
    await expect(page).toHaveURL(/\/ms\/staff\/login$/)
    await page.goto("/en/staff/events/new")
    await expect(page).toHaveURL(/\/en\/staff\/login$/)
  })
})

// Real flow against Supabase: runs only when E2E_STAFF_EMAIL and E2E_STAFF_PASSWORD are set.
// It creates one test event and deletes it again afterwards.
const staffEmail = process.env.E2E_STAFF_EMAIL
const staffPassword = process.env.E2E_STAFF_PASSWORD

test.describe("real staff events flow", () => {
  test.skip(!staffEmail || !staffPassword, "set E2E_STAFF_EMAIL and E2E_STAFF_PASSWORD to run")

  let createdEventId: string | null = null

  // Removes only the event this test created (its slots go with it), using the secret key from .env.local.
  test.afterAll(async () => {
    if (!createdEventId) return
    loadEnvConfig(process.cwd())
    const admin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SECRET_KEY!,
      { auth: { persistSession: false } },
    )
    await admin.from("events").delete().eq("id", createdEventId)
  })

  test("EVENTS-E2E-02 creates an event, adds slots, publishes, closes and deletes a slot", async ({
    page,
  }) => {
    // Sign in.
    await page.goto("/en/staff/login")
    await page.getByLabel("Email").fill(staffEmail!)
    await page.getByLabel("Password").fill(staffPassword!)
    await page.getByRole("button", { name: "Sign in" }).click()
    await expect(page).toHaveURL(/\/en\/staff$/)

    // Untick the waiting list and submit with a past date: the error shows and the box stays unticked.
    await page.getByRole("link", { name: "Manage events" }).click()
    await page.getByRole("link", { name: "New event" }).click()
    const title = `E2E event ${Date.now()}`
    await page.getByLabel("Event name").fill(title)
    await page.getByLabel("Date").fill("2020-01-01")
    await page.getByLabel("Limit for the whole event").fill("10")
    await page.getByLabel("Address").fill("Dewan Orang Ramai")
    await page.getByRole("checkbox", { name: "Keep a waiting list when slots are full" }).click()
    await page.getByRole("button", { name: "Save as draft" }).click()
    await expect(page.getByText("The date can't be in the past.")).toBeVisible()
    await expect(
      page.getByRole("checkbox", { name: "Keep a waiting list when slots are full" }),
    ).not.toBeChecked()

    // Fix the date (30 days ahead) and save: the event keeps "waiting list off".
    const date = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    await page.getByLabel("Date").fill(date)
    await page.getByRole("button", { name: "Save as draft" }).click()

    await expect(page.getByRole("heading", { name: title })).toBeVisible()
    await expect(page.getByText("Waiting list off")).toBeVisible()
    createdEventId = page.url().split("/").pop() ?? null
    await expect(page.getByRole("button", { name: "Publish" })).toBeDisabled()

    // Add a 09:00 slot for 6 people; it shows in Malaysia time.
    await page.getByLabel("Start time (Malaysia time)").fill("09:00")
    await page.getByLabel("Limit for this slot").fill("6")
    await page.getByRole("button", { name: "Add slot" }).click()
    await expect(page.getByRole("cell", { name: "09:00–10:00" })).toBeVisible()

    // A second slot for 6 would take the total to 12, over the event's 10.
    await page.getByLabel("Start time (Malaysia time)").fill("11:00")
    await page.getByLabel("Limit for this slot").fill("6")
    await page.getByRole("button", { name: "Add slot" }).click()
    await expect(
      page.getByText("The slot limits would add up to more than the event's limit."),
    ).toBeVisible()

    // Publish. visible: true because Next 16 keeps the events list page in the DOM, hidden,
    // after navigating away (cacheComponents), and its table can show other "Published" badges.
    await page.getByRole("button", { name: "Publish" }).click()
    await expect(
      page.getByText("Published", { exact: true }).filter({ visible: true }),
    ).toBeVisible()

    // Close, reopen, then delete the slot (it has no bookings).
    await page.getByRole("button", { name: "Close", exact: true }).click()
    await expect(page.getByRole("cell", { name: "Closed by staff" })).toBeVisible()
    await page.getByRole("button", { name: "Reopen" }).click()
    await expect(page.getByRole("cell", { name: "Open", exact: true })).toBeVisible()

    const results = await new AxeBuilder({ page }).analyze()
    expect(
      results.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? "")),
    ).toEqual([])

    await page.getByRole("button", { name: "Delete" }).click()
    await expect(page.getByText("No time slots yet.")).toBeVisible()
  })
})

test.describe("staff events accessibility", () => {
  test("EVENTS-E2E-03 the signed-out redirect lands on an accessible login page", async ({
    page,
  }) => {
    await page.goto("/en/staff/events/new")
    await expect(page.getByRole("heading", { name: "Staff sign in" })).toBeVisible()
    const results = await new AxeBuilder({ page }).analyze()
    expect(results.violations).toEqual([])
  })
})
