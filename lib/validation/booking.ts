import { z } from "zod"

// Round 1: the basic rules a developer would write first.
export const bookingSchema = z.object({
  slotId: z.uuid(),
  firstName: z.string().min(1),
  email: z.email(),
  over18: z.literal(true),
  privacyConsent: z.literal(true),
  locale: z.enum(["en", "ms"]),
})

export type BookingInput = z.infer<typeof bookingSchema>