// S1-4: a small coloured label showing an event's status.
import { useTranslations } from "next-intl"

import { Badge } from "@/components/ui/badge"
import type { EventSummary } from "@/lib/events/queries"

// Published stands out; draft is quiet; closed and completed are outlined.
const variants = {
  draft: "secondary",
  published: "default",
  closed: "outline",
  completed: "outline",
} as const

/** Shows "Draft", "Published", "Closed" or "Completed" in the page's language. */
export function StatusBadge({ status }: { status: EventSummary["status"] }) {
  const t = useTranslations("StaffEvents.status")
  return <Badge variant={variants[status]}>{t(status)}</Badge>
}
