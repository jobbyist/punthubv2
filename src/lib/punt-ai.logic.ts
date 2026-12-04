export const PUNT_AI_MAX_MESSAGE_CHARS = 1_000;
export const PUNT_AI_LIVE_CREDIT_COST = 2;
/** The price when paid from free Founding Member credits. Mirrors credit_prices.founding_credits. */
export const PUNT_AI_FOUNDING_CREDIT_COST = 3;

/** The price in a credit_quote() reply; the standard price if there is no usable one. */
export function quotedCost(quote: unknown): number {
  const value = (quote as { credits?: unknown } | null)?.credits;
  return typeof value === "number" && value > 0 ? value : PUNT_AI_LIVE_CREDIT_COST;
}
/** The data notice a member accepts before their first PUNT AI question. */
/** 1.3.1 is announced on Friday 11 December 2026 at 12:00 SAST; the number changes then. */
export function puntAiVersion(now = Date.now()): string {
  return now >= Date.parse("2026-12-11T10:00:00Z") ? "1.3.1 (beta)" : "1.3.0 (beta)";
}
export const PUNT_AI_GUIDANCE_KEY = "punt_ai_guidance";
export const PUNT_AI_GUIDANCE_MAX = 1500;
export const PUNT_AI_DOWN_REASONS = ["wrong", "outdated", "missing", "sources", "other"] as const;

export const PUNT_AI_CHAT_NOTICE_VERSION = "2026-12-04-punt-ai-v3";

export function normalizePuntAiQuestion(value: string): string {
  return value
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .slice(0, PUNT_AI_MAX_MESSAGE_CHARS);
}

export function isPuntAiOddsQuestion(value: string): boolean {
  return /\b(odds|bookmaker|betting line|price comparison|market price)\b/i.test(value);
}

export function containsPuntAiPrivateContext(value: string): boolean {
  return /\b(my (?:name|age|email|phone|address|account|password|id|balance|profile|health|symptoms|diagnosis|medication|condition|subscription|credits|transactions|wallet|picks|bets|slips|record)|i live at|my personal|my bank|my medical)\b/i.test(
    value,
  );
}

/** Strip likely personal identifiers before sending a prompt to an external model or search provider. */
export function scrubPuntAiMessage(value: string): string {
  return value
    .slice(0, PUNT_AI_MAX_MESSAGE_CHARS)
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[redacted email]")
    .replace(/(?:\+?27|0)\s?\d{2}[\s-]?\d{3}[\s-]?\d{4}\b/g, "[redacted phone]")
    .replace(/@[a-z0-9_]{2,30}\b/gi, "[redacted handle]")
    .replace(/\b(?:[Mm]y name is|[Ii]'m)\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?/g, "[redacted name]")
    .replace(/\b[Ii] am\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?(?=[,.;!?]|$)/g, "[redacted name]")
    .replace(/\b(?:i am|i'm|my age is|age)\s+\d{1,2}\b/gi, "[redacted age]")
    .replace(/\b\d{10,}\b/g, "[redacted number]")
    .replace(/https?:\/\/\S+/gi, "[link omitted]")
    .trim();
}

export type PuntAiLanguage = "en" | "af";

/** Signs of gambling harm: PUNT AI stops the banter, declines betting help and gives the helpline. */
export function showsPuntAiHarmSigns(value: string): boolean {
  return /\b(chas(?:e|ing) (?:my )?loss(?:es)?|(?:can'?t|cannot) stop (?:betting|gambling)|addicted|gambling problem|problem gambling|lost (?:all|everything|my (?:rent|salary|savings))|borrow(?:ed|ing)? (?:money )?to (?:bet|gamble)|win it (?:all )?back|self[- ]?exclu\w*|suicid\w*|verslaaf|kan nie ophou (?:wed|dobbel)|verliese (?:terugwen|jaag)|alles verloor)\b/i.test(
    value,
  );
}

export const PUNT_AI_HARM_ANSWER: Record<PuntAiLanguage, string> = {
  en: "Let's put the football talk aside. What you've described can be a sign that gambling is hurting you, so I won't help with betting here. Please call the National Responsible Gambling Programme on 0800 006 008. It is free and confidential. You can also take a break or self-exclude on Puntr's Responsible Play page.",
  af: "Kom ons los eers die sokkerpraatjies. Wat jy beskryf, kan 'n teken wees dat dobbel jou skade doen, daarom gaan ek nie hier met weddery help nie. Bel asseblief die Nasionale Verantwoordelike Dobbelprogram by 0800 006 008. Dit is gratis en vertroulik. Jy kan ook op Puntr se Verantwoordelike Spel-bladsy 'n breek neem of jouself uitsluit.",
};

export function puntAiVoice(language: PuntAiLanguage): string {
  return [
    language === "af" ? "Answer in clear Afrikaans." : "Answer in South African English.",
    "Voice: a casual South African football mate, with a little humour and sarcasm and real confidence about football.",
    "Joke about football only, never about the member, their money, losses or betting.",
    "Confidence is never certainty about an outcome. Give no betting tips, staking advice or odds.",
    "Open with a one-line summary, then a few short bullet key points. Write recent form only from sourced results, newest last, as letters such as W D L W W.",
    "Cover football only. For any other sport or subject, say briefly that you only cover football for now.",
  ].join(" ");
}

export type PuntAiAccess =
  { ok: true; charge: number } | { ok: false; code: "upgrade_required" | "confirm_required" };

/** No free allowance: Pro is included; everyone else sees the price and confirms before a paid answer. */
export function puntAiAccess(input: {
  pro: boolean;
  balance: number;
  confirmed: boolean;
  cost?: number;
}): PuntAiAccess {
  const cost = input.cost ?? PUNT_AI_LIVE_CREDIT_COST;
  if (input.pro) return { ok: true, charge: 0 };
  if (input.balance < cost) return { ok: false, code: "upgrade_required" };
  return input.confirmed ? { ok: true, charge: cost } : { ok: false, code: "confirm_required" };
}

/** An active self-exclusion or break closes PUNT AI. A lapsed timed break does not. */
export function hasActivePlayRestriction(
  rows: { kind: string; ends_at: string | null }[],
  now: Date,
): boolean {
  return rows.some(
    (r) => r.kind === "self_exclusion" || !r.ends_at || Date.parse(r.ends_at) > now.getTime(),
  );
}

/** PUNT AI's own provider spend ceilings in US dollars (owner: US$50 a month on Parallel, reviewed weekly). */
export const PUNT_AI_MONTHLY_CEILING_USD = 50;
export const PUNT_AI_DAILY_CEILING_USD = 3;

export function puntAiOverCeiling(
  rows: { estimated_cost_usd: number | string | null; claimed_at: string }[],
  now: Date,
): boolean {
  const day = now.toISOString().slice(0, 10);
  let month = 0;
  let today = 0;
  for (const row of rows) {
    const cost = Number(row.estimated_cost_usd ?? 0);
    month += cost;
    if (row.claimed_at.slice(0, 10) === day) today += cost;
  }
  return month >= PUNT_AI_MONTHLY_CEILING_USD || today >= PUNT_AI_DAILY_CEILING_USD;
}
