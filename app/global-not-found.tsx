import type { Metadata } from "next"

import { fontClassNames } from "./fonts"
import "./globals.css"

export const metadata: Metadata = {
  title: "Page not found",
}

// Only for paths proxy.ts skips (e.g. /api/x, /missing.txt). Other unknown URLs, even
// /fr/x, are redirected into a locale and get app/[locale]/not-found.tsx instead.
// Bypasses the [locale] layout, so it has its own <html>.
export default function GlobalNotFound() {
  return (
    <html lang="en" className={`${fontClassNames} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-4 p-6">
          <h1 className="text-3xl font-semibold">Page not found</h1>
          <p>The page you are looking for does not exist.</p>
        </main>
      </body>
    </html>
  )
}
