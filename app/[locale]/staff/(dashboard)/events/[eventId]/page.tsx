// S1, S2-1, TS-1..3: one event's page (/en/staff/events/{id}): details, Publish, the slots table and the add-slot form.
import type { Locale } from "next-intl"
import { getTranslations } from "next-intl/server"
import { notFound } from "next/navigation"
import { Suspense } from "react"

import { AddSlotForm } from "@/components/events/add-slot-form"
import { StatusBadge } from "@/components/events/status-badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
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
import { deleteSlot, publishEvent, setSlotClosed } from "@/lib/events/actions"
import type { EventError } from "@/lib/events/errors"
import { getEventWithSlots, type SlotRow } from "@/lib/events/queries"
import { formatEventDate, formatSlotRange } from "@/lib/events/time"

// Errors that the publish, close and delete actions can send back in ?error=.
const pageErrors: EventError[] = ["no_slots", "slot_has_bookings", "not_found", "server_error"]

/**
 * Page frame. The event id, ?error=, the staff check and the event are all read behind Suspense:
 * the id is only known at request time, so awaiting params out here would block prerendering.
 */
export default async function EventPage({
  params,
  searchParams,
}: PageProps<"/[locale]/staff/events/[eventId]">) {
  const t = await getTranslations("StaffEvents")

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 p-6">
      <Link href="/staff/events" className="text-sm underline">
        {t("backToList")}
      </Link>
      <Suspense fallback={<p className="text-muted-foreground">{t("loading")}</p>}>
        <EventDetails params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  )
}

/** Checks the visitor is staff, loads the event (or shows "not found") and lays out the page. */
async function EventDetails({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; eventId: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const { locale: rawLocale, eventId } = await params
  const locale = rawLocale as Locale // the [locale] layout has already checked it
  await requireStaff(locale)
  const [event, query, t] = await Promise.all([
    getEventWithSlots(eventId),
    searchParams,
    getTranslations("StaffEvents"),
  ])
  if (!event) notFound()

  // Only show known error keys, so a hand-typed ?error= can't print anything else.
  const error = pageErrors.find((key) => key === query.error)
  const canPublish = event.slots.length > 0

  return (
    <>
      {/* Event details and Publish. */}
      <section className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold">{event.title}</h1>
          <StatusBadge status={event.status} />
        </div>
        <p>
          {formatEventDate(event.eventDate, locale)} ·{" "}
          {[event.location, event.town, event.postcode].filter(Boolean).join(", ")}
        </p>
        <p className="text-muted-foreground">
          {t("detailCapacity", { capacity: event.capacity })} ·{" "}
          {event.waitlistEnabled ? t("waitlistOn") : t("waitlistOff")}
        </p>
        {event.description && <p className="whitespace-pre-line">{event.description}</p>}

        {error && (
          <Alert variant="destructive">
            <AlertDescription>{t(`errors.${error}`)}</AlertDescription>
          </Alert>
        )}

        {event.status === "draft" && (
          <form action={publishEvent.bind(null, locale, event.id)} className="flex flex-col gap-1">
            <Button
              type="submit"
              disabled={!canPublish}
              aria-describedby={canPublish ? undefined : "publish-hint"}
              className="self-start"
            >
              {t("publish")}
            </Button>
            {!canPublish && (
              <p id="publish-hint" className="text-muted-foreground text-sm">
                {t("publishHint")}
              </p>
            )}
          </form>
        )}
      </section>

      {/* Slots table. */}
      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">{t("slotsTitle")}</h2>
        {event.slots.length === 0 ? (
          <p className="text-muted-foreground">{t("noSlots")}</p>
        ) : (
          // overflow-x-auto lets the table scroll sideways on narrow phones.
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("colTime")}</TableHead>
                  <TableHead className="text-right">{t("colLimit")}</TableHead>
                  <TableHead className="text-right">{t("colBooked")}</TableHead>
                  <TableHead>{t("colState")}</TableHead>
                  <TableHead>{t("colActions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {event.slots.map((slot) => (
                  <SlotTableRow key={slot.id} locale={locale} eventId={event.id} slot={slot} />
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      {/* Add slot. */}
      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">{t("addSlot")}</h2>
        <AddSlotForm locale={locale} eventId={event.id} />
      </section>
    </>
  )
}

/**
 * One slot: time, limit, bookings, state, and Close/Reopen and Delete as small forms (they work
 * without JavaScript). Delete only shows when the slot has never had a booking.
 */
async function SlotTableRow({
  locale,
  eventId,
  slot,
}: {
  locale: Locale
  eventId: string
  slot: SlotRow
}) {
  const t = await getTranslations("StaffEvents")
  const state = slot.closedByStaff ? t("closedByStaff") : slot.isOpen ? t("open") : t("full")

  return (
    <TableRow>
      <TableCell>{formatSlotRange(slot.startsAt, slot.endsAt, locale)}</TableCell>
      <TableCell className="text-right">{slot.capacity}</TableCell>
      <TableCell className="text-right">{slot.bookingCount}</TableCell>
      <TableCell>{state}</TableCell>
      <TableCell>
        <div className="flex gap-2">
          <form action={setSlotClosed.bind(null, locale, eventId, slot.id, !slot.closedByStaff)}>
            <Button type="submit" variant="outline" size="sm">
              {slot.closedByStaff ? t("reopen") : t("close")}
            </Button>
          </form>
          {slot.bookingCount === 0 && (
            <form action={deleteSlot.bind(null, locale, eventId, slot.id)}>
              <Button type="submit" variant="destructive" size="sm">
                {t("delete")}
              </Button>
            </form>
          )}
        </div>
      </TableCell>
    </TableRow>
  )
}
