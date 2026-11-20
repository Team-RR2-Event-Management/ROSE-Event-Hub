// W1-1, W1-2, W1-3, W2-1: one published event's public page (/en/e/{id}), with its booking form.
import type { Locale } from "next-intl"
import { getTranslations } from "next-intl/server"
import { io } from "next/cache"
import { notFound } from "next/navigation"
import { Suspense } from "react"

import { BookingForm } from "@/components/booking/booking-form"
import { Link } from "@/i18n/navigation"
import { pageServedAt } from "@/lib/booking/bot-check"
import { getPublicEvent } from "@/lib/booking/queries"
import { formatEventDate } from "@/lib/events/time"

/**
 * Page frame. The event id and ?ref= are read behind Suspense: they're only known at request time,
 * so awaiting them out here would block prerendering.
 */
export default async function PublicEventPage({
  params,
  searchParams,
}: PageProps<"/[locale]/e/[eventId]">) {
  const t = await getTranslations("PublicEvents")

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 p-4 sm:p-6">
      <Link href="/" className="text-sm underline">
        {t("backToEvents")}
      </Link>
      <Suspense fallback={<p className="text-muted-foreground">{t("loading")}</p>}>
        <EventDetails params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  )
}

/** Loads the published event (or shows "not found") and lays out its details and the booking form. */
async function EventDetails({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; eventId: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const { locale: rawLocale, eventId } = await params
  const locale = rawLocale as Locale // the [locale] layout has already checked it
  await io() // the slot list depends on the current time, so this is never prerendered
  const [event, query, t] = await Promise.all([
    getPublicEvent(eventId, new Date()),
    searchParams,
    getTranslations("PublicEvents"),
  ])
  // Behind Suspense the page has already started streaming, so this shows the not-found page
  // with a noindex tag but an HTTP status of 200, not 404 (Next 16 docs: streaming.md, "Status codes").
  if (!event) notFound()

  // W1-2: a leader's code from their link. bookingSchema drops a malformed one, so it's passed as-is.
  const refCode = typeof query.ref === "string" ? query.ref : null
  const where = [event.location, event.town, event.postcode].filter(Boolean).join(", ")

  return (
    <>
      {/* Event details. */}
      <section className="flex flex-col gap-3">
        <h1 className="text-2xl font-semibold">{event.title}</h1>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
          <dt className="font-medium">{t("whenLabel")}</dt>
          <dd>{formatEventDate(event.eventDate, locale)}</dd>
          <dt className="font-medium">{t("whereLabel")}</dt>
          <dd>{where}</dd>
        </dl>
        {event.description && <p className="whitespace-pre-line">{event.description}</p>}
      </section>

      {/* Booking form, or a note when no times are left or every time is full with no waiting list. */}
      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold">{t("bookTitle")}</h2>
        {event.isBookable ? (
          <BookingForm
            locale={locale}
            slots={event.slots}
            waitlistEnabled={event.waitlistEnabled}
            refCode={refCode}
            startedAt={pageServedAt()} // for the bot check; per request, because io() ran above
          />
        ) : (
          <p>{event.slots.length > 0 ? t("allFull") : t("noSlots")}</p>
        )}
      </section>
    </>
  )
}
