// F1 follow-up: chooses which translations are sent to the browser for client components.

/**
 * Returns only the named namespaces of a messages object, so a client provider sends the
 * browser just what its components use. Unknown names are skipped.
 */
export function pickMessages<M extends Record<string, unknown>>(
  messages: M,
  namespaces: readonly string[],
): Partial<M> {
  return Object.fromEntries(
    Object.entries(messages).filter(([name]) => namespaces.includes(name)),
  ) as Partial<M>
}
