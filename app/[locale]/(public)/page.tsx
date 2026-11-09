// Public home page (/en). Placeholder until the event pages (W1-1) are built.
// The (public) route group holds the public booking pages without adding to the URL.
import { getTranslations } from "next-intl/server"

/** Title and intro in the visitor's language. */
export default async function HomePage() {
  const t = await getTranslations("HomePage")

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-4 p-6">
      <h1 className="text-3xl font-semibold">{t("title")}</h1>
      <p className="text-lg">{t("intro")}</p>
    </main>
  )
}
