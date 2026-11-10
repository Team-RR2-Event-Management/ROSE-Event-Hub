// C3: tests for getStaff() and requireStaff(), with Supabase and redirect replaced by fakes.
import { beforeEach, describe, expect, it, vi } from "vitest"

// Fake login claims and profile row each test can set, plus a log of call order.
let claims: { sub: string; email?: string } | null = null
let profile: { data: { role: string; email: string | null } | null; error: unknown } = {
  data: null,
  error: null,
}
const eq = vi.fn()
const calls: string[] = []

vi.mock("server-only", () => ({}))

vi.mock("next/cache", () => ({
  io: async () => {
    calls.push("io")
  },
}))

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: {
      getClaims: async () => {
        calls.push("getClaims")
        return { data: claims ? { claims } : null, error: null }
      },
    },
    from: () => ({
      select: () => ({
        eq: (column: string, value: string) => {
          eq(column, value)
          return { single: async () => profile }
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

const { getStaff, requireStaff } = await import("@/lib/auth/guards")

beforeEach(() => {
  claims = null
  profile = { data: null, error: null }
  eq.mockClear()
  calls.length = 0
})

describe("getStaff", () => {
  it("AUTH-GRD-01 returns null when there is no login", async () => {
    expect(await getStaff()).toBeNull()
  })

  it("AUTH-GRD-02 returns null for a leader", async () => {
    claims = { sub: "u1" }
    profile = { data: { role: "leader", email: "l@rose.org" }, error: null }
    expect(await getStaff()).toBeNull()
  })

  it("AUTH-GRD-03 returns the staff user", async () => {
    claims = { sub: "u1" }
    profile = { data: { role: "staff", email: "s@rose.org" }, error: null }
    expect(await getStaff()).toEqual({ userId: "u1", email: "s@rose.org" })
    expect(eq).toHaveBeenCalledWith("id", "u1")
  })

  // Fail closed: if the database can't answer, the person isn't treated as staff.
  it("AUTH-GRD-04 returns null when the profile can't be read", async () => {
    claims = { sub: "u1" }
    profile = { data: null, error: { message: "boom" } }
    expect(await getStaff()).toBeNull()
  })

  // getClaims() reads the clock, which Next refuses while prerendering, so io() must come first.
  it("AUTH-GRD-07 waits on io() before checking the login", async () => {
    await getStaff()
    expect(calls).toEqual(["io", "getClaims"])
  })
})

describe("requireStaff", () => {
  it("AUTH-GRD-05 redirects to the login page in the same language", async () => {
    await expect(requireStaff("ms")).rejects.toThrow(
      'REDIRECT:{"href":"/staff/login","locale":"ms"}',
    )
  })

  it("AUTH-GRD-06 returns the staff user when signed in as staff", async () => {
    claims = { sub: "u1" }
    profile = { data: { role: "staff", email: "s@rose.org" }, error: null }
    expect(await requireStaff("en")).toEqual({ userId: "u1", email: "s@rose.org" })
  })
})
