// S1-1..3, S2-1, S2-5: create-event page (/en/staff/events/new).
import type { Locale } from "next-intl"
import { getTranslations } from "next-intl/server"
import { Suspense } from "react"

import { EventForm } from "@/components/events/event-form"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Link } from "@/i18n/navigation"
import { requireStaff } from "@/lib/auth/guards"

/** Page frame; the staff check and the form stream in behind Suspense. */
export default async function NewEventPage({ params }: PageProps<"/[locale]/staff/events/new">) {
  const { locale } = await params
  const t = await getTranslations("StaffEvents")

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 p-6">
      <Link href="/staff/events" className="text-sm underline">
        {t("backToList")}
      </Link>
      <Suspense fallback={<p className="text-muted-foreground">{t("loading")}</p>}>
        <NewEvent locale={locale} />
      </Suspense>
    </main>
  )
}

/** Checks the visitor is staff (or redirects to login), then shows the form. */
async function NewEvent({ locale }: { locale: Locale }) {
  await requireStaff(locale)
  const t = await getTranslations("StaffEvents")

  return (
    <Card>
      <CardHeader>
        {/* CardTitle is a div, so the h1 inside gives the page its heading. */}
        <CardTitle>
          <h1 className="text-xl">{t("newTitle")}</h1>
        </CardTitle>
        <CardDescription>{t("newDescription")}</CardDescription>
      </CardHeader>
      <CardContent>
        <EventForm locale={locale} />
      </CardContent>
    </Card>
  )
}
