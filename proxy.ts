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
  // Every path except /api routes, Next.js and Vercel internals, and static files.
  // Regex: "api/" or exactly "api" (so /apiary still runs), and only real file extensions,
  // so a page path that happens to contain a dot is not skipped.
  matcher:
    "/((?!api/|api$|_next/|_vercel/|.*\\.(?:ico|png|jpe?g|gif|svg|webp|avif|txt|xml|json|webmanifest|js|css|map|woff2?|ttf|pdf)$).*)",
}
