import { hasLocale } from "next-intl"
import { getRequestConfig } from "next-intl/server"
import { notFound } from "next/navigation"
import * as rootParams from "next/root-params"

import { routing } from "./routing"

// Server Components read the locale from the [locale] segment. Server Actions and
// Route Handlers can't, so they must pass it explicitly, e.g.
// getTranslations({ locale, namespace: "Booking" }). A passed locale usually comes
// from form data, so an unknown one falls back to the default instead of crashing.
export default getRequestConfig(async ({ locale }) => {
  if (locale === undefined) {
    const segment = await rootParams.locale()
    if (!hasLocale(routing.locales, segment)) notFound()
    locale = segment
  } else if (!hasLocale(routing.locales, locale)) {
    locale = routing.defaultLocale
  }

  return {
    locale,
    messages: (await import(`../messages/${locale}.json`)).default,
  }
})
