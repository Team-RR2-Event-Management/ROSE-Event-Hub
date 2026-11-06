import { describe, expect, it, vi } from "vitest"

import getRequestConfig from "@/i18n/request"

// next/root-params and next-intl's server build only load inside Next.js, so
// stand them in: getRequestConfig just returns the function it wraps.
vi.mock("next/root-params", () => ({ locale: async () => "en" }))
vi.mock("next-intl/server", () => ({ getRequestConfig: <T>(fn: T) => fn }))

const requestLocale = Promise.resolve(undefined)

describe("i18n request config", () => {
  it("falls back to English for an unknown locale passed by a Server Action", async () => {
    const config = await getRequestConfig({ locale: "fr", requestLocale })
    expect(config.locale).toBe("en")
  })

  it("keeps a valid locale passed by a Server Action", async () => {
    const config = await getRequestConfig({ locale: "ms", requestLocale })
    expect(config.locale).toBe("ms")
    expect(config.messages).toMatchObject({ NotFound: { title: "Halaman tidak dijumpai" } })
  })
})
