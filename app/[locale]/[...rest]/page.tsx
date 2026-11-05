import { notFound } from "next/navigation"

// Sends unknown paths inside a locale to app/[locale]/not-found.tsx, so the 404 is translated.
export default function CatchAll() {
  notFound()
}
