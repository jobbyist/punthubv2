/** Validation for Admin > Emails. Pure, so it is unit-tested. */
import { cleanTargetUrl } from "./admin-notifications";
import { EMAIL_PROVIDERS, isEmailKey, type EmailKey, type EmailProvider } from "./email/registry";

export const CAMPAIGN_AUDIENCES = ["all", "founding"] as const;
export type CampaignAudience = (typeof CAMPAIGN_AUDIENCES)[number];

export interface CampaignInput {
  id: string | null;
  name: string;
  kind: "service" | "marketing";
  audience: CampaignAudience;
  provider: EmailProvider;
  subject: string;
  heading: string | null;
  content: string;
  ctaLabel: string | null;
  ctaUrl: string | null;
}

const obj = (v: unknown) =>
  (typeof v === "object" && v !== null ? v : {}) as Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

function optional(value: unknown, min: number, max: number, field: string): string | null {
  const v = str(value);
  if (!v) return null;
  if (v.length < min || v.length > max)
    throw new Error(`${field} must be ${min}-${max} characters`);
  return v;
}

function required(value: unknown, min: number, max: number, field: string): string {
  const v = optional(value, min, max, field);
  if (!v) throw new Error(`${field} is required`);
  return v;
}

function oneOf<T extends string>(value: unknown, list: readonly T[], field: string): T {
  if (!list.includes(value as T)) throw new Error(`invalid ${field}`);
  return value as T;
}

export function parseId(input: unknown): { id: string } {
  const id = str(obj(input)["id"]);
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error("invalid id");
  return { id };
}

export function parseTemplateInput(input: unknown): {
  key: EmailKey;
  provider: EmailProvider;
  subject: string | null;
  heading: string | null;
  body: string | null;
} {
  const o = obj(input);
  if (!isEmailKey(o["key"])) throw new Error("unknown email");
  return {
    key: o["key"],
    provider: oneOf(o["provider"], EMAIL_PROVIDERS, "provider"),
    subject: optional(o["subject"], 3, 140, "subject"),
    heading: optional(o["heading"], 3, 140, "heading"),
    body: optional(o["body"], 3, 5000, "note"),
  };
}

export function parseCampaignInput(input: unknown): CampaignInput {
  const o = obj(input);
  const link = cleanTargetUrl(o["ctaUrl"]);
  const ctaLabel = optional(o["ctaLabel"], 2, 40, "button label");
  if (Boolean(link) !== Boolean(ctaLabel))
    throw new Error("a button needs both a label and a link");
  return {
    id: str(o["id"]) ? parseId(o).id : null,
    name: required(o["name"], 3, 80, "name"),
    kind: oneOf(o["kind"], ["service", "marketing"] as const, "type"),
    audience: oneOf(o["audience"], CAMPAIGN_AUDIENCES, "audience"),
    provider: oneOf(o["provider"], EMAIL_PROVIDERS, "provider"),
    subject: required(o["subject"], 3, 140, "subject"),
    heading: optional(o["heading"], 3, 140, "heading"),
    content: required(o["content"], 3, 5000, "message"),
    ctaLabel,
    // Emails need absolute links.
    ctaUrl: link?.startsWith("/") ? `https://puntr.co.za${link}` : link,
  };
}
