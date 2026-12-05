export interface StatusInput {
  status: string;
  user_id: string | null;
  referral_code: string | null;
  discount_code: string | null;
  trial_started_at: string | null;
  trial_ends_at: string | null;
  onboarding_completed_at: string | null;
  under_review: boolean;
}

/** The onboarding view of a record. It reads the stored status and never overwrites it. */
export function onboardingStatus(a: StatusInput, today: string): string {
  if (a.status === "prospect") return "Prospect";
  if (a.status === "declined") return "Declined";
  if (a.status === "paused") return "Suspended";
  if (a.under_review) return "Under Review";
  if (
    a.status === "completed" ||
    (a.status === "trial" && a.trial_ends_at && a.trial_ends_at < today)
  )
    return "Expired";
  if (!a.user_id || !a.referral_code || !a.discount_code) return "Awaiting Credentials";
  if (!a.onboarding_completed_at) return a.trial_started_at ? "Awaiting Onboarding" : "Approved";
  const started = !!a.trial_started_at && a.trial_started_at <= today;
  return a.status === "active" || (a.status === "trial" && started)
    ? "Active"
    : "Onboarding Complete";
}

export function onboardingSteps(a: StatusInput): [string, boolean][] {
  return [
    ["Member account linked", !!a.user_id],
    ["Referral code", !!a.referral_code],
    ["Discount code", !!a.discount_code],
    ["Trial dates", !!a.trial_started_at && !!a.trial_ends_at],
    ["Onboarding confirmed", !!a.onboarding_completed_at],
  ];
}

/** CSV with spreadsheet formulas neutralised. */
export function toCsv(rows: Record<string, unknown>[]): string {
  const columns = Object.keys(rows[0] ?? {});
  const cell = (value: unknown) => {
    let text = value === null || value === undefined ? "" : String(value);
    if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return `"${text.replace(/"/g, '""')}"`;
  };
  return [
    columns.map(cell).join(","),
    ...rows.map((r) => columns.map((c) => cell(r[c])).join(",")),
  ].join("\r\n");
}
