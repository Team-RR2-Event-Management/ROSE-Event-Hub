import type { Metadata } from "next"
import { hasLocale, NextIntlClientProvider } from "next-intl"
import { getTranslations } from "next-intl/server"
import { notFound } from "next/navigation"

import { fontClassNames } from "../fonts"
import "../globals.css"
import { routing } from "@/i18n/routing"

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }))
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Metadata")
  return { title: t("title"), description: t("description") }
}

export default async function LocaleLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params
  if (!hasLocale(routing.locales, locale)) notFound()

  return (
    <html lang={locale} className={`${fontClassNames} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        {/* messages={null}: send no translations to the browser by default. Each area that has
            Client Components adds its own provider with only the namespaces they use
            (see app/[locale]/staff/layout.tsx). Server Components are unaffected. */}
        <NextIntlClientProvider messages={null}>{children}</NextIntlClientProvider>
      </body>
    </html>
  )
}
