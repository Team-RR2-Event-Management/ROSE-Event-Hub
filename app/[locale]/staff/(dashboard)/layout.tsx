// C3: header for every signed-in staff page. Not a security check: each page calls requireStaff().
import { getTranslations } from "next-intl/server"

import { Button } from "@/components/ui/button"
import { signOutStaff } from "@/lib/auth/actions"

/** Title and Sign out button above the page. */
export default async function StaffLayout({ children, params }: LayoutProps<"/[locale]/staff">) {
  const { locale } = await params
  const t = await getTranslations("StaffArea")

  return (
    <div className="flex flex-1 flex-col">
      {/* Header. Sign out is a plain form, so it works without JavaScript. */}
      <header className="flex items-center justify-between border-b px-6 py-3">
        <p className="font-semibold">{t("title")}</p>
        <form action={signOutStaff.bind(null, locale)}>
          <Button type="submit" variant="outline">
            {t("signOut")}
          </Button>
        </form>
      </header>

      {children}
    </div>
  )
}
