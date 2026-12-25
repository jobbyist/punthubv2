/** The account page: a home view plus one view per setting group (`/account?section=alerts`). */
export const ACCOUNT_SECTIONS = ["profile", "teams", "alerts", "plan", "identity"] as const;
export type AccountSection = (typeof ACCOUNT_SECTIONS)[number];

export const isAccountSection = (v: unknown): v is AccountSection =>
  (ACCOUNT_SECTIONS as readonly unknown[]).includes(v);

/** Links used elsewhere (`/account#identity`, emails, checklists) keep working: the hash opens its section. */
const HASH_SECTION: Record<string, AccountSection> = {
  avatar: "profile",
  details: "profile",
  identity: "identity",
  "notification-settings": "alerts",
};
export const sectionForHash = (hash: string): AccountSection | null =>
  HASH_SECTION[hash.replace(/^#/, "")] ?? null;

/** Settings that have their own page, in the order they are listed under the sections above. */
export const ACCOUNT_LINKS = [
  { key: "security", to: "/account/security" },
  { key: "privacy", to: "/account/privacy" },
  { key: "break", to: "/account/responsible-play" },
  { key: "feedback", to: "/account/feedback" },
] as const;

export type CallMark = "W" | "L" | "V";

/** The last ten settled picks, oldest first, from the "WLW..." string the record view keeps newest first. */
export function lastCalls(form: string): { marks: CallMark[]; right: number; decided: number } {
  const marks = [...form.toUpperCase()].filter(
    (c): c is CallMark => c === "W" || c === "L" || c === "V",
  );
  marks.reverse();
  return {
    marks,
    right: marks.filter((m) => m === "W").length,
    decided: marks.filter((m) => m !== "V").length,
  };
}
