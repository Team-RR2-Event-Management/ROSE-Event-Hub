"use client"

// TS-1, TS-3: the add-slot form on an event's page. The start time is Malaysia time on the event's date.
import { useTranslations } from "next-intl"
import { useActionState } from "react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { addSlot } from "@/lib/events/actions"
import { initialSlotFormState } from "@/lib/events/schema"

/**
 * Start time, length and limit. useActionState runs addSlot; on success the page refreshes with
 * the new slot, on failure the error shows and the typed values come back.
 */
export function AddSlotForm({ locale, eventId }: { locale: string; eventId: string }) {
  const t = useTranslations("StaffEvents")
  const [state, formAction, pending] = useActionState(
    addSlot.bind(null, locale, eventId),
    initialSlotFormState,
  )

  const errorId = "add-slot-error"
  const describedBy = state.error ? errorId : undefined

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {/* Error message. key={attempt} re-announces a repeated error to screen readers. */}
      {state.error && (
        <Alert key={state.attempt} id={errorId} variant="destructive">
          <AlertDescription>{t(`errors.${state.error}`)}</AlertDescription>
        </Alert>
      )}

      {/* The three boxes sit in a row on wider screens. */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="flex flex-col gap-2">
          <Label htmlFor="startTime">{t("startTimeLabel")}</Label>
          <Input
            id="startTime"
            name="startTime"
            type="time"
            required
            defaultValue={state.values.startTime ?? ""}
            aria-describedby={describedBy}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="durationMinutes">{t("durationLabel")}</Label>
          <Input
            id="durationMinutes"
            name="durationMinutes"
            type="number"
            required
            min={10}
            max={480}
            step={5}
            defaultValue={state.values.durationMinutes ?? "60"}
            aria-describedby={describedBy}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="slotCapacity">{t("slotCapacityLabel")}</Label>
          <Input
            id="slotCapacity"
            name="capacity"
            type="number"
            required
            min={1}
            max={5000}
            step={1}
            defaultValue={state.values.capacity ?? ""}
            aria-describedby={describedBy}
          />
        </div>
      </div>

      <Button type="submit" disabled={pending} className="self-start">
        {pending ? t("adding") : t("addSlot")}
      </Button>
    </form>
  )
}
