/**
 * One request for the same question asked at the same moment. Several parts of a page ask for the same thing as it
 * opens (the header, a card and a pop-up each want the member's followed teams), and each used to send its own request.
 *
 * Nothing is kept once the answer is in, so nobody sees an older answer than before. Browser only: on the server two
 * visitors' requests run in one process, so a read there is never shared. Keys for a member's own data carry their id.
 */
const waiting = new Map<string, Promise<unknown>>();

export function sharedRead<T>(
  key: string,
  read: () => Promise<T>,
  inBrowser = typeof window !== "undefined",
): Promise<T> {
  if (!inBrowser) return read();
  const already = waiting.get(key);
  if (already) return already as Promise<T>;
  const mine: Promise<T> = read().finally(() => {
    if (waiting.get(key) === mine) waiting.delete(key);
  });
  waiting.set(key, mine);
  return mine;
}

/** Call after a change, so the next read asks again instead of joining one that started before the change. */
export function forgetReads(prefix = ""): void {
  for (const key of [...waiting.keys()]) if (key.startsWith(prefix)) waiting.delete(key);
}
