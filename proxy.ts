import createMiddleware from "next-intl/middleware"
import type { NextRequest } from "next/server"

import { routing } from "@/i18n/routing"
import { copySessionToResponse, updateSession } from "@/lib/supabase/proxy"

const handleI18nRouting = createMiddleware(routing)

export async function proxy(request: NextRequest) {
  // Refresh the session first: it writes the new token into request.cookies,
  // so the locale routing below forwards it to Server Components.
  const { response: session } = await updateSession(request)
  return copySessionToResponse(session, handleI18nRouting(request))
}

export const config = {
  // Every path except API routes, Next.js internals and files with an extension.
  matcher: "/((?!api|trpc|_next|_vercel|.*\\..*).*)",
}
