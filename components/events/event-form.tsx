"use client"

// S1-1..3, S2-1, S2-5: the create-event form. A Client Component so errors show without a page reload.
import { useTranslations } from "next-intl"
import { useActionState } from "react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { createEvent } from "@/lib/events/actions"
import { initialEventFormState } from "@/lib/events/schema"

/**
 * Event details form. useActionState runs createEvent on submit; on success the action opens the
 * new event's page, on failure it returns the error and the typed values, which re-fill the boxes.
 */
export function EventForm({ locale }: { locale: string }) {
  const t = useTranslations("StaffEvents")
  const [state, formAction, pending] = useActionState(
    createEvent.bind(null, locale),
    initialEventFormState,
  )

  const errorId = "event-form-error"
  const describedBy = state.error ? errorId : undefined
  const value = (name: string) => state.values[name] ?? ""
  // Ticked by default; after a failed submit, keep whatever the user chose.
  const waitlistChecked = state.attempt === 0 || state.values.waitlistEnabled === "on"

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {/* Error message. key={attempt} re-announces a repeated error to screen readers. */}
      {state.error && (
        <Alert key={state.attempt} id={errorId} variant="destructive">
          <AlertDescription>{t(`errors.${state.error}`)}</AlertDescription>
        </Alert>
      )}

      {/* Name, date and the event's overall limit. */}
      <div className="flex flex-col gap-2">
        <Label htmlFor="title">{t("titleLabel")}</Label>
        <Input
          id="title"
          name="title"
          required
          maxLength={150}
          defaultValue={value("title")}
          aria-describedby={describedBy}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="eventDate">{t("dateLabel")}</Label>
          <Input
            id="eventDate"
            name="eventDate"
            type="date"
            required
            defaultValue={value("eventDate")}
            aria-describedby={describedBy}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="capacity">{t("capacityLabel")}</Label>
          <Input
            id="capacity"
            name="capacity"
            type="number"
            required
            min={1}
            max={5000}
            step={1}
            defaultValue={value("capacity")}
            aria-describedby={describedBy}
          />
        </div>
      </div>

      {/* Where it happens. */}
      <div className="flex flex-col gap-2">
        <Label htmlFor="location">{t("locationLabel")}</Label>
        <Input
          id="location"
          name="location"
          required
          maxLength={200}
          autoComplete="street-address"
          defaultValue={value("location")}
          aria-describedby={describedBy}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="town">{t("townLabel")}</Label>
          <Input
            id="town"
            name="town"
            maxLength={100}
            autoComplete="address-level2"
            defaultValue={value("town")}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="postcode">{t("postcodeLabel")}</Label>
          <Input
            id="postcode"
            name="postcode"
            maxLength={10}
            autoComplete="postal-code"
            defaultValue={value("postcode")}
          />
        </div>
      </div>

      {/* Description and the waiting-list switch. */}
      <div className="flex flex-col gap-2">
        <Label htmlFor="description">{t("descriptionLabel")}</Label>
        <Textarea
          id="description"
          name="description"
          maxLength={2000}
          rows={4}
          defaultValue={value("description")}
        />
      </div>
      <div className="flex items-center gap-2">
        {/* Base UI's checkbox adds a hidden input, so it is sent as "on" when ticked. */}
        {/* key={attempt} remounts it after each submit: React resets the form, and without a
            remount Base UI's hidden input would drift from the box shown on screen. */}
        <Checkbox
          key={state.attempt}
          id="waitlistEnabled"
          name="waitlistEnabled"
          value="on"
          defaultChecked={waitlistChecked}
        />
        <Label htmlFor="waitlistEnabled">{t("waitlistLabel")}</Label>
      </div>

      {/* Submit, disabled while saving to stop double sends. */}
      <Button type="submit" disabled={pending} className="self-start">
        {pending ? t("saving") : t("save")}
      </Button>
    </form>
  )
}
