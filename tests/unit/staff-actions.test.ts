// C1: tests for the sign-in and sign-out actions, with Supabase and redirect replaced by fakes.
import { beforeEach, describe, expect, it, vi } from "vitest"

import { initialStaffLoginState } from "@/lib/auth/schema"

// Fake Supabase behaviour each test can set.
const signInWithPassword = vi.fn()
const signOut = vi.fn()
let profileRole = "staff"
let profileError: unknown = null
const eq = vi.fn()

vi.mock("server-only", () => ({}))

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { signInWithPassword, signOut },
    from: () => ({
      select: () => ({
        eq: (column: string, value: string) => {
          eq(column, value)
          return {
            single: async () =>
              profileError ? { data: null, error: profileError } : { data: { role: profileRole } },
          }
        },
      }),
    }),
  }),
}))

// The real redirect throws; this fake throws a readable message instead.
vi.mock("@/i18n/navigation", () => ({
  redirect: (args: unknown) => {
    throw new Error("REDIRECT:" + JSON.stringify(args))
  },
}))

const { signInStaff, signOutStaff } = await import("@/lib/auth/actions")

// Builds the FormData a browser would send from the login form.
function form(email: string, password: string): FormData {
  const data = new FormData()
  data.set("email", email)
  data.set("password", password)
  return data
}

beforeEach(() => {
  signInWithPassword.mockReset()
  signOut.mockReset()
  signInWithPassword.mockResolvedValue({ data: { user: { id: "u1" } }, error: null })
  signOut.mockResolvedValue({ error: null })
  profileRole = "staff"
  profileError = null
  eq.mockClear()
})

describe("signInStaff", () => {
  it("AUTH-ACT-01 returns invalid_input for a bad email without calling Supabase", async () => {
    const state = await signInStaff("en", initialStaffLoginState, form("nope", "pw"))
    expect(state).toEqual({ error: "invalid_input", email: "nope", attempt: 1 })
    expect(signInWithPassword).not.toHaveBeenCalled()
  })

  it("AUTH-ACT-02 returns invalid_credentials for a wrong password", async () => {
    signInWithPassword.mockResolvedValue({
      data: { user: null },
      error: { code: "invalid_credentials", status: 400 },
    })
    const state = await signInStaff("en", initialStaffLoginState, form("s@rose.org", "bad"))
    expect(state.error).toBe("invalid_credentials")
  })

  it("AUTH-ACT-03 signs staff in and redirects to /staff", async () => {
    await expect(
      signInStaff("en", initialStaffLoginState, form(" S@Rose.org ", " pw ")),
    ).rejects.toThrow('REDIRECT:{"href":"/staff","locale":"en"}')
    expect(signInWithPassword).toHaveBeenCalledWith({ email: "s@rose.org", password: " pw " })
  })

  // A leader's correct password must not get them in, or leave them signed in.
  it("AUTH-ACT-04 refuses a non-staff account and signs it straight out", async () => {
    profileRole = "leader"
    const state = await signInStaff("en", initialStaffLoginState, form("l@rose.org", "pw"))
    expect(state.error).toBe("not_staff")
    expect(signOut).toHaveBeenCalledWith({ scope: "local" })
  })

  it("AUTH-ACT-05 returns rate_limited when Supabase says too many attempts", async () => {
    signInWithPassword.mockResolvedValue({
      data: { user: null },
      error: { code: "over_request_rate_limit", status: 429 },
    })
    const state = await signInStaff("en", initialStaffLoginState, form("s@rose.org", "pw"))
    expect(state.error).toBe("rate_limited")
  })

  // Supabase returns network (status 0) and server (5xx) failures as errors, not throws.
  it("AUTH-ACT-10 returns server_error when Supabase can't be reached (status 0)", async () => {
    signInWithPassword.mockResolvedValue({ data: { user: null }, error: { status: 0 } })
    const state = await signInStaff("en", initialStaffLoginState, form("s@rose.org", "pw"))
    expect(state.error).toBe("server_error")
  })

  it("AUTH-ACT-11 returns server_error when Supabase has a server error (503)", async () => {
    signInWithPassword.mockResolvedValue({ data: { user: null }, error: { status: 503 } })
    const state = await signInStaff("en", initialStaffLoginState, form("s@rose.org", "pw"))
    expect(state.error).toBe("server_error")
  })

  it("AUTH-ACT-12 returns server_error when the profile can't be read", async () => {
    profileError = { message: "boom" }
    const state = await signInStaff("en", initialStaffLoginState, form("s@rose.org", "pw"))
    expect(state.error).toBe("server_error")
    expect(signOut).toHaveBeenCalledWith({ scope: "local" })
  })

  it("AUTH-ACT-13 reads the role of the user who just signed in", async () => {
    await expect(
      signInStaff("en", initialStaffLoginState, form("s@rose.org", "pw")),
    ).rejects.toThrow("REDIRECT:")
    expect(eq).toHaveBeenCalledWith("id", "u1")
  })

  // The counter lets the form re-announce a repeated error to screen readers.
  it("AUTH-ACT-14 counts failed attempts", async () => {
    signInWithPassword.mockResolvedValue({
      data: { user: null },
      error: { code: "invalid_credentials", status: 400 },
    })
    const first = await signInStaff("en", initialStaffLoginState, form("s@rose.org", "bad"))
    const second = await signInStaff("en", first, form("s@rose.org", "bad"))
    expect([first.attempt, second.attempt]).toEqual([1, 2])
  })

  it("AUTH-ACT-06 returns server_error if Supabase throws unexpectedly", async () => {
    signInWithPassword.mockRejectedValue(new Error("fetch failed"))
    const state = await signInStaff("en", initialStaffLoginState, form("s@rose.org", "pw"))
    expect(state.error).toBe("server_error")
  })

  it("AUTH-ACT-07 falls back to English for an unknown locale", async () => {
    await expect(
      signInStaff("fr", initialStaffLoginState, form("s@rose.org", "pw")),
    ).rejects.toThrow('REDIRECT:{"href":"/staff","locale":"en"}')
  })

  // >>> Generated by Claude Code (26 Nov 2026): AUTH-ACT-10, a path-like locale (review minor C1)
  // The locale is bound into the action in the browser, so it can be tampered with. A value
  // like "../x" must fall back to English (safeLocale), never become part of the redirect path.
  it("AUTH-ACT-10 falls back to English for a path-like locale such as ../x", async () => {
    await expect(
      signInStaff("../x", initialStaffLoginState, form("s@rose.org", "pw")),
    ).rejects.toThrow('REDIRECT:{"href":"/staff","locale":"en"}')
    await expect(
      signInStaff("../x", initialStaffLoginState, form("s@rose.org", "pw")),
    ).rejects.not.toThrow("../x")
  })
  // <<< End generated by Claude Code
})

describe("signOutStaff", () => {
  it("AUTH-ACT-08 signs out this device and goes to the login page", async () => {
    await expect(signOutStaff("ms")).rejects.toThrow(
      'REDIRECT:{"href":"/staff/login","locale":"ms"}',
    )
    expect(signOut).toHaveBeenCalledWith({ scope: "local" })
  })

  it("AUTH-ACT-09 still goes to the login page if sign-out reports an error", async () => {
    signOut.mockResolvedValue({ error: { code: "unexpected_failure" } })
    await expect(signOutStaff("en")).rejects.toThrow(
      'REDIRECT:{"href":"/staff/login","locale":"en"}',
    )
  })
})
