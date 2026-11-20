// W2-1: a simple bot check for the public booking form, with no third-party service and no tracking.

/** A hidden field people never see or fill in. Bots that fill every field give themselves away. */
export const HONEYPOT_FIELD = "website"

/** When the page was served (milliseconds since 1970), sent back with the form. */
export const STARTED_AT_FIELD = "startedAt"

/** Nobody can choose a time, type a name and email and tick two boxes faster than this. */
export const MIN_FILL_MS = 2_000

/** The time the server sends the page, for STARTED_AT_FIELD. Call it after io(), in a server component. */
export function pageServedAt(): number {
  return Date.now()
}

/**
 * True when the form looks bot-sent: the honeypot is filled in, or it came back too fast
 * (or without a readable page time). Simple bots are stopped; a determined one could forge the time.
 */
export function looksLikeBot(
  honeypot: string | undefined,
  startedAt: string | undefined,
  now: number,
): boolean {
  if (honeypot) return true
  const started = Number(startedAt)
  if (!startedAt || !Number.isFinite(started)) return true
  return now - started < MIN_FILL_MS
}
