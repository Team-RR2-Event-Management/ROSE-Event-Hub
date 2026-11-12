// C1, S1: gives the staff area's client forms their translations, and nothing else.
import { NextIntlClientProvider } from "next-intl"
import { getMessages } from "next-intl/server"
import type { ReactNode } from "react"

import { pickMessages } from "@/lib/i18n-messages"

// Namespaces used by Client Components under /staff (the login form and the event forms).
// Add a namespace here when a new staff Client Component calls useTranslations.
const staffClientNamespaces = ["StaffLogin", "StaffEvents"]

/**
 * Wraps every /staff page. Server Components translate on the server and need nothing from here.
 * Typed with a plain ReactNode (not LayoutProps) so it builds whichever /staff pages exist yet.
 */
export default async function StaffMessagesLayout({ children }: { children: ReactNode }) {
  const messages = await getMessages()
  return (
    <NextIntlClientProvider messages={pickMessages(messages, staffClientNamespaces)}>
      {children}
    </NextIntlClientProvider>
  )
}
