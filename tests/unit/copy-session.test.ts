import { NextResponse } from "next/server"
import { describe, expect, it } from "vitest"

import { copySessionToResponse } from "@/lib/supabase/proxy"

describe("copySessionToResponse", () => {
  it("copies cookies onto a redirect", () => {
    const from = NextResponse.next()
    from.cookies.set("sb-x-auth-token", "abc")
    from.headers.set("cache-control", "private, no-store")
    const to = NextResponse.redirect("http://localhost/en")

    const result = copySessionToResponse(from, to)

    expect(result).toBe(to)
    expect(to.cookies.get("sb-x-auth-token")?.value).toBe("abc")
    expect(to.headers.get("cache-control")).toBe("private, no-store")
    expect(to.headers.get("location")).toBe("http://localhost/en")
  })

  it("leaves headers alone when there are none", () => {
    const result = copySessionToResponse(NextResponse.next(), NextResponse.next())

    expect(result.headers.get("cache-control")).toBeNull()
  })
})
