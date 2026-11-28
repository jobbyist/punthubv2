/**
 * Boot helpers that keep the app from waiting forever on something that never answers.
 *
 * Installed PWAs (notably iOS standalone) can leave `supabase.auth.getSession()` pending when the browser's Web Locks
 * or storage are slow or unavailable, and a rejected call used to skip `setLoading(false)`. Either way a signed-out
 * visitor stayed on skeletons. `settleWithin` gives the session lookup a deadline and a fallback so the page always
 * renders its signed-out state.
 */
export const SESSION_BOOT_TIMEOUT_MS = 4000;

export type Settled<T> = { value: T; timedOut: boolean; failed: boolean };

/** Resolves with the promise's value, or with `fallback` if it rejects or takes longer than `ms`. Never rejects. */
export function settleWithin<T>(
  promise: PromiseLike<T>,
  ms: number,
  fallback: T,
): Promise<Settled<T>> {
  return new Promise((resolve) => {
    let done = false;
    const finish = (result: Settled<T>) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve(result);
    };
    const timer = setTimeout(() => finish({ value: fallback, timedOut: true, failed: false }), ms);
    Promise.resolve(promise).then(
      (value) => finish({ value, timedOut: false, failed: false }),
      () => finish({ value: fallback, timedOut: false, failed: true }),
    );
  });
}
