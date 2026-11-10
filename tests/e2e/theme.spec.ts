// F7: checks pages use the Geist font, not the browser's default serif.
import { expect, test } from "@playwright/test"

test("THEME-E2E-01 pages use the Geist font", async ({ page }) => {
  await page.goto("/en")
  const font = await page.locator("body").evaluate((el) => getComputedStyle(el).fontFamily)
  expect(font).toMatch(/Geist/i)
})
