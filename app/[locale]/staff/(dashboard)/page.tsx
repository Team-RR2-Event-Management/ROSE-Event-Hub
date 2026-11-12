// C3, S1-4: staff dashboard home (/en/staff): a greeting and a link to the events list.
import type { Locale } from "next-intl"
import { getTranslations } from "next-intl/server"
import { Suspense } from "react"

import { buttonVariants } from "@/components/ui/button"
import { Link } from "@/i18n/navigation"
import { requireStaff } from "@/lib/auth/guards"

/** Page frame; the login check streams in behind Suspense (Cache Components). */
export default async function StaffHomePage({ params }: PageProps<"/[locale]/staff">) {
  const { locale } = await params
  const t = await getTranslations("StaffArea")

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-4 p-6">
      <Suspense fallback={<p className="text-muted-foreground">{t("loading")}</p>}>
        <StaffHome locale={locale} />
      </Suspense>
    </main>
  )
}

/** Checks the visitor is staff (or redirects to login), then greets them and links to the events. */
async function StaffHome({ locale }: { locale: Locale }) {
  const staff = await requireStaff(locale)
  const t = await getTranslations("StaffArea")
  const tEvents = await getTranslations("StaffEvents")

  return (
    <>
      <h1 className="text-2xl font-semibold">{t("homeTitle")}</h1>
      <p className="text-muted-foreground">{t("signedInAs", { email: staff.email })}</p>
      <Link href="/staff/events" className={buttonVariants({ className: "self-start" })}>
        {tEvents("manageEvents")}
      </Link>
    </>
  )
}
