"use client" // error pages must be Client Components

// W1-1: shown instead of Next's default error page when a public page fails, e.g. the database is down.
import { useTranslations } from "next-intl"

import { Button } from "@/components/ui/button"

/**
 * A friendly message in the visitor's language with a Try again button. retry() re-renders the
 * page, which works once the database is back. The error itself is logged on the server, not shown.
 */
export default function PublicError({ retry }: { error: unknown; retry: () => void }) {
  const t = useTranslations("PublicError")

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 p-4 sm:p-6">
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      <p>{t("body")}</p>
      <Button onClick={() => retry()} className="self-start">
        {t("retry")}
      </Button>
    </main>
  )
}
