import { z } from "zod"

const namePattern = /^[\p{L}\p{M}' ./-]+$/u

// Round 2: stricter rules, after the first test round found six problems.
export const bookingSchema = z.strictObject({
  slotId: z.uuid(),
  firstName: z.string().trim().min(1).max(100).regex(namePattern),
  email: z.email().max(254),
  over18: z.literal(true),
  privacyConsent: z.literal(true),
  locale: z.enum(["en", "ms"]),
})

export type BookingInput = z.infer<typeof bookingSchema>
