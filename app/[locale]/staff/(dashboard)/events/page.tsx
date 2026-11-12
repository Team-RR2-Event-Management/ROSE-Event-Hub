// S1-4: staff events list (/en/staff/events), each event with its date, town, status and limit.
import type { Locale } from "next-intl"
import { getTranslations } from "next-intl/server"
import { Suspense } from "react"

import { StatusBadge } from "@/components/events/status-badge"
import { buttonVariants } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Link } from "@/i18n/navigation"
import { requireStaff } from "@/lib/auth/guards"
import { listEvents } from "@/lib/events/queries"
import { formatEventDate } from "@/lib/events/time"

/** Page frame with the heading; the staff check and the list stream in behind Suspense. */
export default async function EventsPage({ params }: PageProps<"/[locale]/staff/events">) {
  const { locale } = await params
  const t = await getTranslations("StaffEvents")

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-4 p-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">{t("listTitle")}</h1>
        <Link href="/staff/events/new" className={buttonVariants()}>
          {t("newEvent")}
        </Link>
      </div>
      <Suspense fallback={<p className="text-muted-foreground">{t("loading")}</p>}>
        <EventsTable locale={locale} />
      </Suspense>
    </main>
  )
}

/** Checks the visitor is staff (or redirects to login), then lists every event. */
async function EventsTable({ locale }: { locale: Locale }) {
  await requireStaff(locale)
  const [events, t] = await Promise.all([listEvents(), getTranslations("StaffEvents")])

  if (events.length === 0) return <p className="text-muted-foreground">{t("empty")}</p>

  return (
    // overflow-x-auto lets the table scroll sideways on narrow phones.
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("colTitle")}</TableHead>
            <TableHead>{t("colDate")}</TableHead>
            <TableHead>{t("colTown")}</TableHead>
            <TableHead>{t("colStatus")}</TableHead>
            <TableHead className="text-right">{t("colCapacity")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {events.map((event) => (
            <TableRow key={event.id}>
              <TableCell>
                <Link href={`/staff/events/${event.id}`} className="font-medium underline">
                  {event.title}
                </Link>
              </TableCell>
              <TableCell>{formatEventDate(event.eventDate, locale)}</TableCell>
              <TableCell>{event.town ?? "–"}</TableCell>
              <TableCell>
                <StatusBadge status={event.status} />
              </TableCell>
              <TableCell className="text-right">{event.capacity}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
