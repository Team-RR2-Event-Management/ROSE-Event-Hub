// F1 follow-up: the browser only receives the translations its client components need.
import { expect, test } from "@playwright/test"

// A sentence that only exists in the StaffLogin namespace.
const staffOnlyText = "Sign in to manage events and bookings."

test("MSG-E2E-01 a public page does not send staff translations to the browser", async ({
  page,
}) => {
  const response = await page.goto("/en")
  expect(await response!.text()).not.toContain(staffOnlyText)
})

test("MSG-E2E-02 the staff login page still gets its translations", async ({ page }) => {
  await page.goto("/en/staff/login")
  await expect(page.getByText(staffOnlyText)).toBeVisible()
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible()
})
