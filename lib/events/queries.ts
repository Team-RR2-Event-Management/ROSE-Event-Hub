// S1-4, TS-2: staff reads of events and their slots. Call only after requireStaff();
// RLS on events, time_slots and bookings also refuses anyone who isn't staff.
import "server-only"

import { z } from "zod"

import { createClient } from "@/lib/supabase/server"

/** One row of the staff events list. */
export type EventSummary = {
  id: string
  title: string
  eventDate: string
  town: string | null
  status: "draft" | "published" | "closed" | "completed"
  capacity: number
}

/** One time slot. bookingCount counts every booking row, cancelled ones included. */
export type SlotRow = {
  id: string
  startsAt: string
  endsAt: string
  capacity: number
  isOpen: boolean
  closedByStaff: boolean
  bookingCount: number
}

/** An event with everything the detail page shows, slots sorted by start time. */
export type EventDetail = EventSummary & {
  description: string
  location: string
  postcode: string | null
  waitlistEnabled: boolean
  slots: SlotRow[]
}

// Columns shared by the list and the detail page.
const summaryColumns = "id, title, event_date, town, status, capacity"

// Turns a database row (snake_case) into an EventSummary.
function toSummary(row: {
  id: string
  title: string
  event_date: string
  town: string | null
  status: string
  capacity: number
}): EventSummary {
  return {
    id: row.id,
    title: row.title,
    eventDate: row.event_date,
    town: row.town,
    status: row.status as EventSummary["status"], // the database CHECK allows only these four
    capacity: row.capacity,
  }
}

/** All events, newest date first. Throws if the database fails, so Next shows its error page instead of an empty list. */
export async function listEvents(): Promise<EventSummary[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("events")
    .select(summaryColumns)
    .order("event_date", { ascending: false })
  if (error) throw new Error(`listEvents failed: ${error.code}`)
  return data.map(toSummary)
}

/**
 * One event with its slots and each slot's booking count, or null if there is no such event.
 * The id comes from the URL, so a non-uuid is treated as "not found" without asking the database.
 */
export async function getEventWithSlots(eventId: string): Promise<EventDetail | null> {
  if (!z.uuid().safeParse(eventId).success) return null

  const supabase = await createClient()
  const { data, error } = await supabase
    .from("events")
    .select(
      `${summaryColumns}, description, location, postcode, waitlist_enabled,
       time_slots(id, starts_at, ends_at, capacity, is_open, closed_by_staff, bookings(count))`,
    )
    .eq("id", eventId)
    .single()
  if (error?.code === "PGRST116") return null // .single() found no row
  if (error) throw new Error(`getEventWithSlots failed: ${error.code}`)

  const slots = data.time_slots
    .map((slot) => ({
      id: slot.id,
      startsAt: slot.starts_at,
      endsAt: slot.ends_at,
      capacity: slot.capacity,
      isOpen: slot.is_open,
      closedByStaff: slot.closed_by_staff,
      bookingCount: slot.bookings[0]?.count ?? 0,
    }))
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))

  return {
    ...toSummary(data),
    description: data.description,
    location: data.location,
    postcode: data.postcode,
    waitlistEnabled: data.waitlist_enabled,
    slots,
  }
}
