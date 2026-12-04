import { bookmakerBySlug } from "@/lib/bookmaker-directory";

/** True when the partner's directory listing records a foreign licence only. */
export function isOffshorePartner(slug: string | null | undefined): boolean {
  return Boolean(slug) && bookmakerBySlug(slug as string)?.licenceType === "offshore";
}
