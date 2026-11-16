// F1 follow-up: tests for choosing which message namespaces are sent to the browser.
import { describe, expect, it } from "vitest"

import { pickMessages } from "@/lib/i18n-messages"

const messages = { StaffLogin: { title: "Staff sign in" }, Home: { title: "Hi" }, Other: {} }

describe("pickMessages", () => {
  it("MSG-PICK-01 keeps only the named namespaces", () => {
    expect(pickMessages(messages, ["StaffLogin"])).toEqual({
      StaffLogin: { title: "Staff sign in" },
    })
  })

  it("MSG-PICK-02 ignores a namespace that does not exist", () => {
    expect(pickMessages(messages, ["Missing", "Home"])).toEqual({ Home: { title: "Hi" } })
  })
})
