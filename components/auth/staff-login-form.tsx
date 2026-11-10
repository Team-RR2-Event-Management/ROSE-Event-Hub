"use client"

// C1: the staff sign-in form. A Client Component so errors show without a page reload.
import { useTranslations } from "next-intl"
import { useActionState } from "react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { signInStaff } from "@/lib/auth/actions"
import { initialStaffLoginState } from "@/lib/auth/schema"

/**
 * Email and password form. useActionState runs signInStaff on submit and returns the last
 * result (state) and whether it's still working (pending). The locale is bound into the action.
 */
export function StaffLoginForm({ locale }: { locale: string }) {
  const t = useTranslations("StaffLogin")
  const [state, formAction, pending] = useActionState(
    signInStaff.bind(null, locale),
    initialStaffLoginState,
  )

  // Links the error to both boxes for screen readers; marks them invalid only for typing errors.
  const errorId = "staff-login-error"
  const describedBy = state.error ? errorId : undefined
  const invalid = state.error === "invalid_input" || state.error === "invalid_credentials"

  return (
    <Card>
      <CardHeader>
        {/* CardTitle is a div, so the h1 inside gives the page its heading. */}
        <CardTitle>
          <h1 className="text-xl">{t("title")}</h1>
        </CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="flex flex-col gap-4">
          {/* Error message. key={attempt} re-announces a repeated error to screen readers. */}
          {state.error && (
            <Alert key={state.attempt} id={errorId} variant="destructive">
              <AlertDescription>{t(`errors.${state.error}`)}</AlertDescription>
            </Alert>
          )}

          {/* Email (re-filled after a failed attempt). */}
          <div className="flex flex-col gap-2">
            <Label htmlFor="email">{t("emailLabel")}</Label>
            {/* Based on: W3Schools, "HTML <input> autocomplete Attribute",
                https://www.w3schools.com/tags/att_input_autocomplete.asp */}
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="username"
              required
              aria-invalid={invalid || undefined}
              aria-describedby={describedBy}
              defaultValue={state.email}
            />
          </div>

          {/* Password (never re-filled). */}
          <div className="flex flex-col gap-2">
            <Label htmlFor="password">{t("passwordLabel")}</Label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              aria-invalid={invalid || undefined}
              aria-describedby={describedBy}
            />
          </div>

          {/* Submit, disabled while signing in to stop double sends. */}
          <Button type="submit" disabled={pending}>
            {pending ? t("submitting") : t("submit")}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
