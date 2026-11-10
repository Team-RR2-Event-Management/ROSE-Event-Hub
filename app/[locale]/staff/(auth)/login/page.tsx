// C1: staff login page (/en/staff/login). The (auth) group keeps it outside the staff header layout.
import { Suspense } from "react"

import { StaffLoginForm } from "@/components/auth/staff-login-form"
import { redirect } from "@/i18n/navigation"
import { getStaff } from "@/lib/auth/guards"

/** Centred login card. Staff who are already signed in are sent on to the dashboard. */
export default async function StaffLoginPage({ params }: PageProps<"/[locale]/staff/login">) {
  const { locale } = await params

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center p-6">
      <StaffLoginForm locale={locale} />

      {/* Reads the login cookie, so it must sit inside Suspense (Cache Components). */}
      <Suspense fallback={null}>
        <RedirectIfStaff locale={locale} />
      </Suspense>
    </main>
  )
}

/** Redirects signed-in staff to /staff; renders nothing. */
async function RedirectIfStaff({ locale }: { locale: string }) {
  if (await getStaff()) redirect({ href: "/staff", locale })
  return null
}
