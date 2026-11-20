"use client"

// W2-6: the confirmation shown in place of the booking form, with the reference or waiting-list number.
import { useTranslations } from "next-intl"
import { useEffect, useRef } from "react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import type { BookingResult } from "@/lib/booking/schema"

/** "You're booked" or "You're on the waiting list". Focus moves to the heading so screen readers read it. */
export function BookingConfirmation({ result }: { result: BookingResult }) {
  const t = useTranslations("BookingForm")
  const headingRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    headingRef.current?.focus()
  }, [])

  const booked = result.status === "booked"
  // role="status", not the Alert's default "alert": focus already moves to the heading, and both
  // together would make screen readers read the confirmation twice.
  return (
    <Alert role="status">
      <AlertTitle>
        <h3 ref={headingRef} tabIndex={-1} className="text-lg font-semibold outline-none">
          {booked ? t("bookedTitle") : t("waitlistedTitle")}
        </h3>
      </AlertTitle>
      <AlertDescription>
        {booked
          ? t("bookedBody", { reference: result.reference })
          : t("waitlistedBody", {
              reference: result.reference,
              position: result.waitlistPosition ?? 0,
            })}
      </AlertDescription>
    </Alert>
  )
}
