"use server"

// S1-1..3, S2-1, S2-5, TS-1..3: staff Server Actions to create and publish events and to add, close and delete slots.
// Each one checks for staff first. The cookie client is used (not the admin key) so RLS also applies.
import { refresh } from "next/cache"
import { z } from "zod"

import { redirect } from "@/i18n/navigation"
import { requireStaff } from "@/lib/auth/guards"
import { safeLocale } from "@/lib/i18n-locale"
import { createClient } from "@/lib/supabase/server"

import { toEventError, type EventError } from "./errors"
import { eventSchema, slotSchema, type EventFormState, type SlotFormState } from "./schema"
import { todayInEventZone, toSlotTimes } from "./time"

// The create form's fields, in the order the form shows them.
const eventFields = [
  "title",
  "description",
  "location",
  "town",
  "postcode",
  "eventDate",
  "capacity",
  "waitlistEnabled",
] as const

// Reads one text field from the form (files and missing fields become undefined).
function field(formData: FormData, name: string): string | undefined {
  const value = formData.get(name)
  return typeof value === "string" ? value : undefined
}

// Ids bound into actions come back from the browser, so they are checked before use.
const isUuid = (id: string) => z.uuid().safeParse(id).success

// Ends a publish/close/delete action on the event page, with ?error= when something went wrong.
function backToEvent(locale: string, eventId: string, error?: EventError | null): never {
  const href = error ? `/staff/events/${eventId}?error=${error}` : `/staff/events/${eventId}`
  return redirect({ href, locale })
}

// Runs database work and turns any throw into server_error (redirect must stay outside this).
async function attempt(work: () => Promise<EventError | null>): Promise<EventError | null> {
  try {
    return await work()
  } catch {
    return "server_error"
  }
}

/**
 * Creates an event as a draft (used with useActionState), then opens its page.
 * On failure it returns the error and the typed values so the form keeps them.
 */
export async function createEvent(
  locale: string,
  prev: EventFormState,
  formData: FormData,
): Promise<EventFormState> {
  const lang = safeLocale(locale)
  const staff = await requireStaff(lang)
  const attemptNo = prev.attempt + 1

  const values: Record<string, string> = {}
  for (const name of eventFields) values[name] = field(formData, name) ?? ""

  // Blank optional boxes are sent as "", which the schema turns into null.
  const parsed = eventSchema.safeParse({
    ...values,
    waitlistEnabled: field(formData, "waitlistEnabled"),
  })
  if (!parsed.success) return { error: "invalid_input", values, attempt: attemptNo }

  const input = parsed.data
  // Compared as "YYYY-MM-DD" text, which sorts the same way as the dates themselves.
  if (input.eventDate < todayInEventZone(new Date())) {
    return { error: "date_in_past", values, attempt: attemptNo }
  }

  let newId: string | null = null
  const error = await attempt(async () => {
    const supabase = await createClient()
    const { data, error } = await supabase
      .from("events")
      .insert({
        title: input.title,
        description: input.description,
        location: input.location,
        town: input.town,
        postcode: input.postcode,
        event_date: input.eventDate,
        capacity: input.capacity,
        waitlist_enabled: input.waitlistEnabled,
        status: "draft", // publishing happens on the event page, once it has slots
        created_by: staff.userId,
      })
      .select("id")
      .single()
    if (error) {
      console.warn("createEvent failed:", error.code) // never log the form data
      return toEventError(error)
    }
    newId = data.id
    return null
  })

  if (error || !newId) return { error: error ?? "server_error", values, attempt: attemptNo }
  return redirect({ href: `/staff/events/${newId}`, locale: lang })
}

/**
 * Adds a time slot to an event (used with useActionState). The start time is Malaysia time on the
 * event's date. The database refuses limits that add up to more than the event's limit.
 */
export async function addSlot(
  locale: string,
  eventId: string,
  prev: SlotFormState,
  formData: FormData,
): Promise<SlotFormState> {
  const lang = safeLocale(locale)
  await requireStaff(lang)
  if (!isUuid(eventId)) return redirect({ href: "/staff/events", locale: lang })

  const values: Record<string, string> = {}
  for (const name of ["startTime", "durationMinutes", "capacity"]) {
    values[name] = field(formData, name) ?? ""
  }
  const failed = (error: EventError): SlotFormState => ({
    error,
    values,
    attempt: prev.attempt + 1,
  })

  const parsed = slotSchema.safeParse(values)
  if (!parsed.success) return failed("invalid_input")

  const error = await attempt(async () => {
    const supabase = await createClient()
    const { data: event, error: readError } = await supabase
      .from("events")
      .select("event_date")
      .eq("id", eventId)
      .single()
    if (readError) return toEventError(readError)

    const { startsAt, endsAt } = toSlotTimes(
      event.event_date,
      parsed.data.startTime,
      parsed.data.durationMinutes,
    )
    // book_slot() refuses slots that have started, so a slot in the past could never be booked.
    if (Date.parse(startsAt) <= Date.now()) return "slot_in_past"

    const { error: insertError } = await supabase.from("time_slots").insert({
      event_id: eventId,
      starts_at: startsAt,
      ends_at: endsAt,
      capacity: parsed.data.capacity,
    })
    if (insertError) {
      console.warn("addSlot failed:", insertError.code)
      return toEventError(insertError)
    }
    return null
  })

  if (error) return failed(error)
  refresh() // re-renders the event page so the new slot shows
  return { error: null, values: {}, attempt: prev.attempt + 1 }
}

/** Publishes a draft event so the public pages can show it. Refused while it has no slots. */
export async function publishEvent(locale: string, eventId: string): Promise<never> {
  const lang = safeLocale(locale)
  await requireStaff(lang)
  if (!isUuid(eventId)) return redirect({ href: "/staff/events", locale: lang })

  const error = await attempt(async () => {
    const supabase = await createClient()
    const { count, error: countError } = await supabase
      .from("time_slots")
      .select("id", { count: "exact", head: true })
      .eq("event_id", eventId)
    if (countError) return toEventError(countError)
    if (!count) return "no_slots"

    // Only a draft can be published, so a double click or an old tab changes nothing.
    const { error: updateError } = await supabase
      .from("events")
      .update({ status: "published" })
      .eq("id", eventId)
      .eq("status", "draft")
    return updateError ? toEventError(updateError) : null
  })

  return backToEvent(lang, eventId, error)
}

/**
 * Closes a slot to new bookings, or reopens it. A database trigger keeps is_open in step
 * (a reopened slot that is already full stays shut).
 */
export async function setSlotClosed(
  locale: string,
  eventId: string,
  slotId: string,
  closed: boolean,
): Promise<never> {
  const lang = safeLocale(locale)
  await requireStaff(lang)
  if (!isUuid(eventId) || !isUuid(slotId)) return redirect({ href: "/staff/events", locale: lang })

  const error = await attempt(async () => {
    const supabase = await createClient()
    // Filtering on event_id too means a slot can only be changed from its own event's page.
    const { error } = await supabase
      .from("time_slots")
      .update({ closed_by_staff: closed === true })
      .eq("id", slotId)
      .eq("event_id", eventId)
    return error ? toEventError(error) : null
  })

  return backToEvent(lang, eventId, error)
}

/** Deletes a slot. The database refuses if it has any bookings; staff are told to close it instead. */
export async function deleteSlot(locale: string, eventId: string, slotId: string): Promise<never> {
  const lang = safeLocale(locale)
  await requireStaff(lang)
  if (!isUuid(eventId) || !isUuid(slotId)) return redirect({ href: "/staff/events", locale: lang })

  const error = await attempt(async () => {
    const supabase = await createClient()
    const { error } = await supabase
      .from("time_slots")
      .delete()
      .eq("id", slotId)
      .eq("event_id", eventId)
    return error ? toEventError(error) : null
  })

  return backToEvent(lang, eventId, error)
}
