// C1, C3: browser tests for the staff login page and staff area protection.
import AxeBuilder from "@axe-core/playwright"
import { expect, test } from "@playwright/test"

test.describe("staff login page", () => {
  test("LOGIN-E2E-01 shows the English sign-in form", async ({ page }) => {
    await page.goto("/en/staff/login")
    await expect(page.getByRole("heading", { name: "Staff sign in" })).toBeVisible()
    await expect(page.getByLabel("Email")).toBeVisible()
    await expect(page.getByLabel("Password")).toBeVisible()
  })

  test("LOGIN-E2E-02 shows the Malay sign-in form", async ({ page }) => {
    await page.goto("/ms/staff/login")
    await expect(page.getByRole("heading", { name: "Log masuk kakitangan" })).toBeVisible()
    await expect(page.locator("html")).toHaveAttribute("lang", "ms")
  })

  // Checks the final URL, not the status code, because the redirect streams in.
  test("STAFF-E2E-01 sends signed-out visitors from /en/staff to the login page", async ({
    page,
  }) => {
    await page.goto("/en/staff")
    await expect(page).toHaveURL(/\/en\/staff\/login$/)
  })

  test("STAFF-E2E-02 keeps Malay visitors in Malay", async ({ page }) => {
    await page.goto("/ms/staff")
    await expect(page).toHaveURL(/\/ms\/staff\/login$/)
    await expect(page.getByRole("heading", { name: "Log masuk kakitangan" })).toBeVisible()
  })

  // Supabase is a placeholder in tests, so any sign-in fails, which is what this needs.
  test("LOGIN-E2E-04 links a failed sign-in's message to the email and password boxes", async ({
    page,
  }) => {
    await page.goto("/en/staff/login")
    await page.getByLabel("Email").fill("staff@rose.org")
    await page.getByLabel("Password").fill("wrong")
    await page.getByRole("button", { name: "Sign in" }).click()

    const alert = page.getByRole("alert").filter({ hasText: /\S/ })
    await expect(alert).toBeVisible()
    const alertId = await alert.getAttribute("id")
    expect(alertId).toBeTruthy()
    await expect(page.getByLabel("Email")).toHaveAttribute("aria-describedby", alertId!)
    await expect(page.getByLabel("Password")).toHaveAttribute("aria-describedby", alertId!)
  })

  test("LOGIN-E2E-03 has no accessibility violations", async ({ page }) => {
    await page.goto("/en/staff/login")
    await expect(page.getByRole("heading", { name: "Staff sign in" })).toBeVisible()
    const results = await new AxeBuilder({ page }).analyze()
    expect(results.violations).toEqual([])
  })
})

// Real sign-in against Supabase: runs only when E2E_STAFF_EMAIL and E2E_STAFF_PASSWORD are set.
const staffEmail = process.env.E2E_STAFF_EMAIL
const staffPassword = process.env.E2E_STAFF_PASSWORD

test.describe("real staff sign-in", () => {
  test.skip(!staffEmail || !staffPassword, "set E2E_STAFF_EMAIL and E2E_STAFF_PASSWORD to run")

  test("STAFF-E2E-03 signs in, sees the dashboard, signs out", async ({ page }) => {
    await page.goto("/en/staff/login")
    await page.getByLabel("Email").fill(staffEmail!)
    await page.getByLabel("Password").fill(staffPassword!)
    await page.getByRole("button", { name: "Sign in" }).click()

    await expect(page).toHaveURL(/\/en\/staff$/)
    await expect(page.getByText(`Signed in as ${staffEmail!.toLowerCase()}`)).toBeVisible()

    await page.getByRole("button", { name: "Sign out" }).click()
    await expect(page).toHaveURL(/\/en\/staff\/login$/)

    await page.goto("/en/staff")
    await expect(page).toHaveURL(/\/en\/staff\/login$/)
  })
})
