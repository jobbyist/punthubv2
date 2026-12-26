/** Beat the market: how far the chance for a pick moved between locking it and kick-off. See docs/MARKET_FEATURES.md. */

/** "+3", "−1" or "0": whole points, with a real minus sign. */
export function signedPoints(points: number): string {
  const n = Math.round(points);
  return n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0";
}

/** "+1.4": an average keeps one place. */
export function signedAverage(value: number): string {
  const n = Math.round(value * 10) / 10;
  return n > 0 ? `+${n.toFixed(1)}` : n < 0 ? `−${(-n).toFixed(1)}` : "0.0";
}

/** Ahead, behind or level once rounded to whole points, so the word always agrees with the number beside it. */
export const callResult = (points: number): "ahead" | "behind" | "level" =>
  Math.round(points) > 0 ? "ahead" : Math.round(points) < 0 ? "behind" : "level";

/** The last ten calls, oldest first, with how many were ahead and their average. */
export function record(calls: readonly { points: number }[]) {
  const last = calls.slice(0, 10).reverse();
  const total = last.reduce((sum, c) => sum + c.points, 0);
  return {
    points: last.map((c) => Math.round(c.points)),
    ahead: last.filter((c) => callResult(c.points) === "ahead").length,
    average: last.length ? total / last.length : 0,
  };
}

/** The first day of the month before `month` ("2027-01-01" gives "2026-12-01"). */
export function monthBefore(month: string): string {
  const [y, m] = month.split("-").map(Number) as [number, number];
  return m === 1 ? `${y - 1}-12-01` : `${y}-${String(m - 1).padStart(2, "0")}-01`;
}
