// S1-1..3, S2-1, S2-5, TS-1, TS-3: rules for the create-event and add-slot forms, plus their form states.
import { z } from "zod"

import type { EventError } from "./errors"

// Optional text box: trimmed, and a blank becomes null so the database stores "no value".
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => value || null)

// Form numbers arrive as text. Blank must fail, so "" is turned into NaN rather than 0.
const wholeNumber = (min: number, max: number) =>
  z.preprocess(
    (value) => (value === "" ? Number.NaN : value),
    z.coerce.number().int().min(min).max(max),
  )

// Postcodes: letters, digits, spaces and hyphens (fits Malaysian and UK formats).
const postcodePattern = /^[A-Za-z0-9 -]*$/

// "HH:MM" on a 24-hour clock, 00:00 to 23:59.
const startTimePattern = /^([01]\d|2[0-3]):[0-5]\d$/

/** The create-event form. A ticked checkbox sends "on"; an unticked one sends nothing. */
export const eventSchema = z.strictObject({
  title: z.string().trim().min(1).max(150),
  description: z.string().trim().max(2000),
  location: z.string().trim().min(1).max(200),
  town: optionalText(100),
  postcode: optionalText(10).refine((value) => value === null || postcodePattern.test(value)),
  eventDate: z.iso.date(),
  capacity: wholeNumber(1, 5000),
  waitlistEnabled: z
    .literal("on")
    .optional()
    .transform((value) => value === "on"),
})

/** The add-slot form: a Malaysia start time, a length in minutes and the slot's limit. */
export const slotSchema = z.strictObject({
  startTime: z.string().regex(startTimePattern),
  durationMinutes: wholeNumber(10, 480),
  capacity: wholeNumber(1, 5000),
})

export type EventInput = z.infer<typeof eventSchema>
export type SlotInput = z.infer<typeof slotSchema>

/** Result of the create-event action. values re-fills the form after an error; attempt re-announces it. */
export type EventFormState = {
  error: EventError | null
  values: Record<string, string>
  attempt: number
}

/** Result of the add-slot action. values re-fills the form after an error (React clears it after every submit). */
export type SlotFormState = {
  error: EventError | null
  values: Record<string, string>
  attempt: number
}

export const initialEventFormState: EventFormState = { error: null, values: {}, attempt: 0 }
export const initialSlotFormState: SlotFormState = { error: null, values: {}, attempt: 0 }
