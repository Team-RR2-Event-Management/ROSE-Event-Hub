import { readFileSync } from "node:fs"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import { routing } from "@/i18n/routing"

type Messages = { [key: string]: string | Messages }

function load(locale: string): Messages {
  return JSON.parse(readFileSync(join(process.cwd(), "messages", `${locale}.json`), "utf8"))
}

function leaves(messages: Messages, prefix = ""): [string, unknown][] {
  return Object.entries(messages).flatMap(([key, value]) =>
    typeof value === "object" && value !== null
      ? leaves(value, `${prefix}${key}.`)
      : [[`${prefix}${key}`, value] as [string, unknown]],
  )
}

describe("messages", () => {
  const [base, ...others] = routing.locales
  const baseKeys = leaves(load(base))
    .map(([key]) => key)
    .sort()

  it.each(others)("en and %s have the same keys", (locale) => {
    const keys = leaves(load(locale))
      .map(([key]) => key)
      .sort()
    expect(keys).toEqual(baseKeys)
  })

  it.each(routing.locales)("%s has no empty strings", (locale) => {
    for (const [key, value] of leaves(load(locale))) {
      expect(typeof value === "string" && value.trim().length > 0, key).toBe(true)
    }
  })
})
