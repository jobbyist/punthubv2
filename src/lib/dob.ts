/** Date of birth as YYYY-MM-DD, and whether that person is 18 on the given day. */
export function validDob(value: string, now = new Date()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value &&
    value >= "1900-01-01" &&
    date.getTime() <= now.getTime()
  );
}

/** Judged on the South African calendar date. */
export function isAdultOn(dob: string, now = new Date()): boolean {
  const today = new Date(now.getTime() + 2 * 3_600_000).toISOString().slice(0, 10);
  const cutoff = `${Number(today.slice(0, 4)) - 18}${today.slice(4)}`;
  return dob <= cutoff;
}
