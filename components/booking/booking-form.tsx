"use client"

// W2-1, W2-2, C5, C8, W1-2: the public booking form. Pick a slot, give a first name and email, tick 18+ and consent.
import { useTranslations, type Locale } from "next-intl"
import { useActionState } from "react"

import { BookingConfirmation } from "@/components/booking/booking-confirmation"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { bookPlace } from "@/lib/booking/actions"
import { HONEYPOT_FIELD, STARTED_AT_FIELD } from "@/lib/booking/bot-check"
import type { PublicSlot } from "@/lib/booking/queries"
import { initialBookingFormState } from "@/lib/booking/schema"
import { formatSlotRange } from "@/lib/events/time"

/**
 * useActionState runs bookPlace. On success the confirmation replaces the form; on failure the error
 * shows above the fields and the typed values come back. refCode is the leader's ?ref= code, if any;
 * startedAt is when the server sent the page, for the bot check.
 */
export function BookingForm({
  locale,
  slots,
  waitlistEnabled,
  refCode,
  startedAt,
}: {
  locale: Locale
  slots: PublicSlot[]
  waitlistEnabled: boolean
  refCode: string | null
  startedAt: number
}) {
  const t = useTranslations("BookingForm")
  const [state, formAction, pending] = useActionState(
    bookPlace.bind(null, locale),
    initialBookingFormState,
  )

  if (state.result) return <BookingConfirmation result={state.result} />

  const errorId = "booking-error"
  const describedBy = state.error ? errorId : undefined
  const value = (name: string) => state.values[name] ?? ""

  return (
    <form action={formAction} className="flex flex-col gap-6">
      {/* Error message. key={attempt} re-announces a repeated error to screen readers. */}
      {state.error && (
        <Alert key={state.attempt} id={errorId} variant="destructive">
          <AlertDescription>{t(`errors.${state.error}`)}</AlertDescription>
        </Alert>
      )}

      {/* W1-2: the leader's code travels with the form, so the booking is credited to them. */}
      {refCode && <input type="hidden" name="refCode" value={refCode} />}

      {/* Bot check: when the page was sent, and a field hidden from people (off-screen, skipped by
          screen readers and the Tab key) that only bots fill in. */}
      <input type="hidden" name={STARTED_AT_FIELD} value={startedAt} />
      <div aria-hidden="true" className="absolute -left-[9999px]">
        <label>
          Website
          <input
            type="text"
            name={HONEYPOT_FIELD}
            tabIndex={-1}
            autoComplete="off"
            defaultValue=""
          />
        </label>
      </div>

      {/* Slot picker. A full slot can still be picked to join the waiting list, if the event has one. */}
      <fieldset className="flex flex-col gap-2" aria-describedby={describedBy}>
        <legend className="mb-2 font-medium">{t("slotLegend")}</legend>
        {slots.map((slot) => {
          const disabled = slot.isFull && !waitlistEnabled
          const status = !slot.isFull
            ? t("placesLeft", { count: slot.placesLeft })
            : waitlistEnabled
              ? t("fullWaitlist")
              : t("full")
          return (
            <label
              key={slot.id}
              className="has-checked:border-primary flex items-center gap-3 rounded-md border p-3 has-disabled:opacity-60"
            >
              <input
                type="radio"
                name="slotId"
                value={slot.id}
                required
                disabled={disabled}
                defaultChecked={value("slotId") === slot.id}
                className="accent-primary size-4"
              />
              <span className="font-medium">
                {formatSlotRange(slot.startsAt, slot.endsAt, locale)}
              </span>
              <span className="text-muted-foreground ml-auto text-sm">{status}</span>
            </label>
          )
        })}
      </fieldset>

      {/* First name and email (re-filled after a failed attempt). */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="firstName">{t("firstNameLabel")}</Label>
          {/* Based on: W3Schools, "HTML <input> autocomplete Attribute",
              https://www.w3schools.com/tags/att_input_autocomplete.asp */}
          <Input
            id="firstName"
            name="firstName"
            required
            maxLength={100}
            autoComplete="given-name"
            defaultValue={value("firstName")}
            aria-describedby={describedBy}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="email">{t("emailLabel")}</Label>
          <Input
            id="email"
            name="email"
            type="email"
            required
            maxLength={254}
            autoComplete="email"
            defaultValue={value("email")}
            aria-describedby={describedBy}
          />
        </div>
      </div>

      {/* C5, C8: both boxes must be ticked. Base UI's checkbox sends "on" through a hidden input;
          key={attempt} remounts it after each submit so it matches the box shown (React resets the form).
          Each box is linked to the error message, and marked invalid when the error is about it. */}
      <div className="flex flex-col gap-3">
        <div className="flex items-start gap-3">
          <Checkbox
            key={`over18-${state.attempt}`}
            id="over18"
            name="over18"
            value="on"
            required
            defaultChecked={value("over18") === "on"}
            aria-describedby={describedBy}
            aria-invalid={state.error === "must_be_18_plus" || undefined}
          />
          <Label htmlFor="over18">{t("over18Label")}</Label>
        </div>
        <div className="flex items-start gap-3">
          <Checkbox
            key={`consent-${state.attempt}`}
            id="privacyConsent"
            name="privacyConsent"
            value="on"
            required
            defaultChecked={value("privacyConsent") === "on"}
            aria-describedby={describedBy}
            aria-invalid={state.error === "consent_required" || undefined}
          />
          <Label htmlFor="privacyConsent" className="leading-snug font-normal">
            {t("consentLabel")}
          </Label>
        </div>
      </div>

      {/* Submit, disabled while booking to stop double sends. */}
      <Button type="submit" disabled={pending} className="self-start">
        {pending ? t("submitting") : t("submit")}
      </Button>
    </form>
  )
}
