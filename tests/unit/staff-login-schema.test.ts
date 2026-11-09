// C1: tests for the staff sign-in rules.
import { describe, expect, it } from "vitest"

import { staffLoginSchema } from "@/lib/auth/schema"

// A valid sign-in; each test changes one thing.
const good = { email: "staff@rose.org", password: "correct horse" }

describe("staffLoginSchema", () => {
  it("AUTH-SCH-01 accepts a valid email and password", () => {
    expect(staffLoginSchema.safeParse(good).success).toBe(true)
  })

  it("AUTH-SCH-02 trims and lowercases the email", () => {
    const result = staffLoginSchema.safeParse({ ...good, email: " Staff@Rose.ORG " })
    expect(result.success && result.data.email).toBe("staff@rose.org")
  })

  it("AUTH-SCH-03 refuses an invalid email", () => {
    expect(staffLoginSchema.safeParse({ ...good, email: "not-an-email" }).success).toBe(false)
  })

  it("AUTH-SCH-04 refuses an empty password", () => {
    expect(staffLoginSchema.safeParse({ ...good, password: "" }).success).toBe(false)
  })

  it("AUTH-SCH-05 keeps the password exactly as typed", () => {
    const result = staffLoginSchema.safeParse({ ...good, password: "  pass  " })
    expect(result.success && result.data.password).toBe("  pass  ")
  })

  it("AUTH-SCH-06 refuses a 300-character email", () => {
    const email = "a".repeat(288) + "@example.com"
    expect(staffLoginSchema.safeParse({ ...good, email }).success).toBe(false)
  })

  it("AUTH-SCH-07 refuses a 1000-character password", () => {
    expect(staffLoginSchema.safeParse({ ...good, password: "x".repeat(1000) }).success).toBe(false)
  })

  it("AUTH-SCH-08 refuses an extra field", () => {
    expect(staffLoginSchema.safeParse({ ...good, role: "staff" }).success).toBe(false)
  })

  // formData.get() returns null for a missing field.
  it("AUTH-SCH-09 refuses a missing email (null)", () => {
    expect(staffLoginSchema.safeParse({ ...good, email: null }).success).toBe(false)
  })
})
