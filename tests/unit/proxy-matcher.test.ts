// F1 follow-up: which paths the proxy (session refresh + language routing) runs on.
// The docs call this unstable_doesProxyMatch, but Next 16.4.3 still ships it under the old middleware name.
import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server"
import { describe, expect, it, vi } from "vitest"

import nextConfig from "@/next.config"

// Only proxy.ts's config is tested, so its two helpers are replaced with stubs.
vi.mock("next-intl/middleware", () => ({ default: () => () => null }))
vi.mock("@/lib/supabase/proxy", () => ({ updateSession: vi.fn(), copySessionToResponse: vi.fn() }))

const { config } = await import("@/proxy")
const runsOn = (url: string) => unstable_doesMiddlewareMatch({ config, nextConfig, url })

describe("proxy matcher", () => {
  it.each(["/", "/en", "/ms/staff/events", "/en/a/abc123"])(
    "PROXY-01 runs on app page %s",
    (url) => {
      expect(runsOn(url)).toBe(true)
    },
  )

  // "/apiary" starts with "api" but is not an API route.
  it("PROXY-02 runs on a page whose name only starts with api", () => {
    expect(runsOn("/apiary")).toBe(true)
  })

  // Only real file extensions are skipped, not any path with a dot in it.
  it("PROXY-03 runs on a page path that contains a dot", () => {
    expect(runsOn("/en/staff/events/v1.2")).toBe(true)
  })

  it.each(["/api", "/api/qr", "/_next/static/chunks/app.js", "/_vercel/insights/script.js"])(
    "PROXY-04 skips API routes and Next/Vercel internals: %s",
    (url) => {
      expect(runsOn(url)).toBe(false)
    },
  )

  it.each(["/favicon.ico", "/robots.txt", "/images/logo.png", "/site.webmanifest"])(
    "PROXY-05 skips static files: %s",
    (url) => {
      expect(runsOn(url)).toBe(false)
    },
  )
})
