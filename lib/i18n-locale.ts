// C1, S1: shared locale check for Server Actions.
import { hasLocale, type Locale } from "next-intl"

import { routing } from "@/i18n/routing"

/** A locale bound into a Server Action comes back from the browser, so only trust "en" or "ms". */
export function safeLocale(locale: string): Locale {
  return hasLocale(routing.locales, locale) ? locale : routing.defaultLocale
}
