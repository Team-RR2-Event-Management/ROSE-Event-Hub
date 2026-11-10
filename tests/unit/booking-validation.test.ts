import { describe, expect, it } from "vitest"

import { bookingSchema } from "@/lib/booking/schema"

// A normal, valid booking. Every test starts from this and changes one thing.
const good = {
  slotId: "3f2b8c1e-5d4a-4b6e-9a7c-1d2e3f4a5b6c",
  firstName: "Siti Aminah",
  email: "siti@example.com",
  over18: true,
  privacyConsent: true,
  locale: "en",
}

function accepts(input: unknown): boolean {
  return bookingSchema.safeParse(input).success
}

// [test ID, description, the data we send]
const mustAccept: [string, string, unknown][] = [
  ["IV-01", "a valid booking", good],
  ["IV-02", "a name with a hyphen and an apostrophe", { ...good, firstName: "Nur-Aina D'Souza" }],
  ["IV-03", "a name with a/l", { ...good, firstName: "Kumar a/l Raju" }],
  ["IV-04", "a name with an accented letter", { ...good, firstName: "Zoë" }],
]

const mustReject: [string, string, unknown][] = [
  ["IV-05", "a missing first name", { ...good, firstName: undefined }],
  ["IV-06", "a first name with only spaces", { ...good, firstName: "   " }],
  ["IV-07", "a very long first name (5000 characters)", { ...good, firstName: "A".repeat(5000) }],
  [
    "IV-08",
    "script-like text in the first name",
    { ...good, firstName: "<script>alert(1)</script>" },
  ],
  [
    "IV-09",
    "SQL-like text in the first name",
    { ...good, firstName: "Robert'); DROP TABLE bookings;--" },
  ],
  ["IV-10", "an invalid email", { ...good, email: "not-an-email" }],
  [
    "IV-11",
    "a very long email (300 characters)",
    { ...good, email: "a".repeat(288) + "@example.com" },
  ],
  [
    "IV-12",
    "an email with a line break",
    { ...good, email: "a@example.com\r\nBcc: x@example.com" },
  ],
  ["IV-13", "the 18+ box not ticked", { ...good, over18: false }],
  ["IV-14", "the privacy box not ticked", { ...good, privacyConsent: false }],
  ["IV-15", "consent sent as the text 'true'", { ...good, privacyConsent: "true" }],
  ["IV-16", "a slot id that is not a UUID", { ...good, slotId: "not-a-uuid" }],
  ["IV-17", "an unsupported language", { ...good, locale: "fr" }],
  [
    "IV-18",
    "an extra field (leaderId)",
    { ...good, leaderId: "3f2b8c1e-5d4a-4b6e-9a7c-1d2e3f4a5b6c" },
  ],
  ["IV-19", "a first name that is a number", { ...good, firstName: 12345 }],
]

describe("booking validation: inputs that must be accepted", () => {
  it.each(mustAccept)("%s accepts %s", (id, description, input) => {
    expect(accepts(input)).toBe(true)
  })
})

describe("booking validation: inputs that must be rejected", () => {
  it.each(mustReject)("%s rejects %s", (id, description, input) => {
    expect(accepts(input)).toBe(false)
  })
})

// W1-2: leader ref codes. Bad codes are dropped, never blocking the booking.
describe("booking validation: leader ref code", () => {
  function keptRefCode(refCode: unknown): unknown {
    const result = bookingSchema.safeParse({ ...good, refCode })
    expect(result.success).toBe(true)
    return result.success ? result.data.refCode : undefined
  }

  it("IV-20 keeps a valid ref code", () => {
    expect(keptRefCode("a1b2c3d4e5")).toBe("a1b2c3d4e5")
  })

  it("IV-21 lowercases a ref code typed in capitals", () => {
    expect(keptRefCode("A1B2C3D4E5")).toBe("a1b2c3d4e5")
  })

  it("IV-22 drops script-like text but still accepts the booking", () => {
    expect(keptRefCode("<script>alert(1)</script>")).toBeUndefined()
  })

  it("IV-23 drops a very long ref code but still accepts the booking", () => {
    expect(keptRefCode("a".repeat(500))).toBeUndefined()
  })

  it("IV-24 drops a ref code that is not text but still accepts the booking", () => {
    expect(keptRefCode(12345)).toBeUndefined()
  })
})
