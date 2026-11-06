import { describe, expect, it } from "vitest"

import { requireEnv } from "@/lib/supabase/env"

describe("requireEnv", () => {
  it("names the missing variable", () => {
    expect(() => requireEnv("SUPABASE_SECRET_KEY", undefined)).toThrow(
      /SUPABASE_SECRET_KEY.*\.env\.example/,
    )
  })

  it("returns the value", () => {
    expect(requireEnv("X", "abc")).toBe("abc")
  })
})
