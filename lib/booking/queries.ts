// W1-1, W1-3, W2-2: public reads of published events and their bookable slots.
// The public role can't read any table, so these use the admin client and select only what the pages show.
import "server-only"

import { z } from "zod"

import { createAdminClient } from "@/lib/supabase/admin"

/** One event in the public list. */
export type PublicEventSummary = {
  id: string
  title: string
  eventDate: string
  town: string | null
}

/** A slot a woman can choose. isFull means she can only join the waiting list (if it's on). */
export type PublicSlot = {
  id: string
  startsAt: string
  endsAt: string
  placesLeft: number
  isFull: boolean
}

/**
 * A published event with its bookable slots, soonest first.
 * isBookable is false when no slot can take a booking (all full and no waiting list), so the page hides the form.
 */
export type PublicEvent = PublicEventSummary & {
  description: string
  location: string
  postcode: string | null
  waitlistEnabled: boolean
  slots: PublicSlot[]
  isBookable: boolean
}

// Bookings that use up a place, exactly as book_slot() counts them.
const activeStatuses = ["booked", "confirmed", "offered"]

/** Published events from `today` ("YYYY-MM-DD", Malaysia time) onwards. Throws if the database fails. */
export async function listUpcomingEvents(today: string): Promise<PublicEventSummary[]> {
  const { data, error } = await createAdminClient()
    .from("events")
    .select("id, title, event_date, town")
    .eq("status", "published")
    .gte("event_date", today)
    .order("event_date", { ascending: true })
  if (error) throw new Error(`listUpcomingEvents failed: ${error.code}`)
  return data.map((row) => ({
    id: row.id,
    title: row.title,
    eventDate: row.event_date,
    town: row.town,
  }))
}

/**
 * One published event with the slots still open to booking (not closed by staff, not started),
 * or null if there's no such published event. The id comes from the URL, so a non-uuid is "not found".
 */
export async function getPublicEvent(eventId: string, now: Date): Promise<PublicEvent | null> {
  if (!z.uuid().safeParse(eventId).success) return null

  const supabase = createAdminClient()
  const { data, error } = await supabase
    .from("events")
    .select(
      `id, title, event_date, town, description, location, postcode, waitlist_enabled,
       time_slots(id, starts_at, ends_at, capacity, is_open, closed_by_staff)`,
    )
    .eq("id", eventId)
    .eq("status", "published")
    .single()
  if (error?.code === "PGRST116") return null // .single() found no row
  if (error) throw new Error(`getPublicEvent failed: ${error.code}`)

  const slots = data.time_slots.filter(
    (slot) => !slot.closed_by_staff && Date.parse(slot.starts_at) > now.getTime(),
  )

  // Count each slot's active bookings in the database (head: true returns the count, no rows), so
  // no booking data leaves the database and the API's 1000-row limit doesn't apply. One query per slot, in parallel.
  const counts = await Promise.all(
    slots.map((slot) =>
      supabase
        .from("bookings")
        .select("id", { count: "exact", head: true })
        .eq("slot_id", slot.id)
        .in("status", activeStatuses),
    ),
  )
  const active = new Map<string, number>()
  counts.forEach(({ count, error: countError }, i) => {
    if (countError) throw new Error(`getPublicEvent failed: ${countError.code}`)
    active.set(slots[i].id, count ?? 0)
  })

  const publicSlots = slots
    .map((slot) => {
      const placesLeft = Math.max(0, slot.capacity - (active.get(slot.id) ?? 0))
      return {
        id: slot.id,
        startsAt: slot.starts_at,
        endsAt: slot.ends_at,
        placesLeft,
        isFull: !slot.is_open || placesLeft === 0,
      }
    })
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))

  return {
    id: data.id,
    title: data.title,
    eventDate: data.event_date,
    town: data.town,
    description: data.description,
    location: data.location,
    postcode: data.postcode,
    waitlistEnabled: data.waitlist_enabled,
    slots: publicSlots,
    isBookable: publicSlots.some((slot) => !slot.isFull || data.waitlist_enabled),
  }
}
