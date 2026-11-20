// W2-1: gives the public pages' client form its translations, and nothing else.
import { NextIntlClientProvider } from "next-intl"
import { getMessages } from "next-intl/server"
import type { ReactNode } from "react"

import { pickMessages } from "@/lib/i18n-messages"

// Namespaces used by Client Components on the public pages (the booking form and the error page).
// Add a namespace here when a new public Client Component calls useTranslations.
const publicClientNamespaces = ["BookingForm", "PublicError"]

/** Wraps every public page. Server Components translate on the server and need nothing from here. */
export default async function PublicMessagesLayout({ children }: { children: ReactNode }) {
  const messages = await getMessages()
  return (
    <NextIntlClientProvider messages={pickMessages(messages, publicClientNamespaces)}>
      {children}
    </NextIntlClientProvider>
  )
}
