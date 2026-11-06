import { expect, test } from "@playwright/test"

test("root redirects to /en", async ({ page }) => {
  await page.goto("/")
  await expect(page).toHaveURL(/\/en$/)
})

test.describe("Malay browser", () => {
  test.use({ locale: "ms-MY" })

  test("Malay browser goes to /ms", async ({ page }) => {
    await page.goto("/")
    await expect(page).toHaveURL(/\/ms$/)
  })
})

test("Malay page is in Malay", async ({ page }) => {
  await page.goto("/ms")
  await expect(page.getByText("Tempah temu janji saringan serviks percuma.")).toBeVisible()
  await expect(page.locator("html")).toHaveAttribute("lang", "ms")
})

test("unknown page is a localized 404", async ({ page }) => {
  const response = await page.goto("/ms/tiada")
  expect(response?.status()).toBe(404)
  await expect(page.getByText("Halaman tidak dijumpai")).toBeVisible()
})

test("unknown locale is a localized 404 under the default locale", async ({ page }) => {
  const response = await page.goto("/fr/x")
  expect(response?.status()).toBe(404)
  await expect(page).toHaveURL(/\/en\/fr\/x$/)
  await expect(page.getByText("Page not found")).toBeVisible()
})
