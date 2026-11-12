// S1, TS-1: Malaysia-time helpers. Staff type local times; the database stores UTC.
import type { Locale } from "next-intl"

/** Events run in Malaysia. All times are shown in this zone, whatever zone the server runs in. */
export const EVENT_TIME_ZONE = "Asia/Kuala_Lumpur"

// Malaysia is UTC+8 all year (no daylight saving), so a fixed offset is safe.
const EVENT_UTC_OFFSET = "+08:00"

// Formatting language for each app locale.
const intlLocale = (locale: Locale) => (locale === "ms" ? "ms-MY" : "en-GB")

/** Turns a date, a "HH:MM" start time (Malaysia time) and a length in minutes into UTC ISO strings. */
export function toSlotTimes(
  eventDate: string,
  startTime: string,
  durationMinutes: number,
): { startsAt: string; endsAt: string } {
  const start = new Date(`${eventDate}T${startTime}:00${EVENT_UTC_OFFSET}`)
  const end = new Date(start.getTime() + durationMinutes * 60_000)
  return { startsAt: start.toISOString(), endsAt: end.toISOString() }
}

/** Today's date in Malaysia as "YYYY-MM-DD" (en-CA formats dates that way). */
export function todayInEventZone(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: EVENT_TIME_ZONE }).format(now)
}

/** Shows an event date such as "Sat 5 Dec 2026". Read at Malaysian midnight so the day never shifts. */
export function formatEventDate(eventDate: string, locale: Locale): string {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    timeZone: EVENT_TIME_ZONE,
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(`${eventDate}T00:00:00${EVENT_UTC_OFFSET}`))
}

/** Shows a slot as "09:30–10:30" in Malaysia time (24-hour clock). */
export function formatSlotRange(startsAt: string, endsAt: string, locale: Locale): string {
  const time = new Intl.DateTimeFormat(intlLocale(locale), {
    timeZone: EVENT_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  })
  return `${time.format(new Date(startsAt))}–${time.format(new Date(endsAt))}`
}
