// W1-1: public home page (/en): the site title and the list of upcoming published events.
// The (public) route group holds the public booking pages without adding to the URL.
import type { Locale } from "next-intl"
import { getLocale, getTranslations } from "next-intl/server"
import { io } from "next/cache"
import { Suspense } from "react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Link } from "@/i18n/navigation"
import { listUpcomingEvents, type PublicEventSummary } from "@/lib/booking/queries"
import { formatEventDate, todayInEventZone } from "@/lib/events/time"

/** Title and intro in the visitor's language, then the event list (loaded behind Suspense). */
export default async function HomePage() {
  const t = await getTranslations("HomePage")
  const tEvents = await getTranslations("PublicEvents")

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 p-4 sm:p-6">
      <section className="flex flex-col gap-4">
        <h1 className="text-3xl font-semibold">{t("title")}</h1>
        <p className="text-lg">{t("intro")}</p>
      </section>
      <Suspense fallback={<p className="text-muted-foreground">{tEvents("loading")}</p>}>
        <UpcomingEvents />
      </Suspense>
    </main>
  )
}

/**
 * Reads the upcoming events. If the database can't be reached it shows a message instead of an
 * error page, so the home page always loads (CI's test server runs without a real database).
 */
async function UpcomingEvents() {
  await io() // "today" depends on the clock, so this is never prerendered
  const [t, locale] = await Promise.all([getTranslations("PublicEvents"), getLocale()])

  let events: PublicEventSummary[]
  try {
    events = await listUpcomingEvents(todayInEventZone(new Date()))
  } catch {
    return (
      <Alert>
        <AlertDescription>{t("loadFailed")}</AlertDescription>
      </Alert>
    )
  }

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-xl font-semibold">{t("upcomingTitle")}</h2>
      {events.length === 0 && <p>{t("noEvents")}</p>}
      {/* One card per event, linking to its booking page. */}
      <ul className="flex flex-col gap-4">
        {events.map((event) => (
          <li key={event.id}>
            <Card>
              <CardHeader>
                <CardTitle>
                  <h3>{event.title}</h3>
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-2">
                <p>
                  {formatEventDate(event.eventDate, locale as Locale)}
                  {event.town && ` · ${event.town}`}
                </p>
                <Link href={`/e/${event.id}`} className="font-medium underline">
                  {t("viewEvent")}
                  <span className="sr-only">: {event.title}</span>
                </Link>
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>
    </section>
  )
}
