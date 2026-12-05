/** Matches the database check on member_details.phone: digits and spaces, with an optional leading plus. */
export function isValidPhone(value: string): boolean {
  return /^\+?[0-9 ]{9,16}$/.test(value.trim());
}
