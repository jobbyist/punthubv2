/**
 * PayFast helpers (server only). Signing, ITN verification and the credit packs a member can buy.
 * The merchant key and passphrase come from the environment and never reach the browser.
 */
import { createHash } from "node:crypto";

import { PACKS } from "@/lib/economics";

export const PACK_NAMES = PACKS.map((p) => p.name) as readonly string[];
export type PackName = (typeof PACKS)[number]["name"];

export function findPack(name: unknown) {
  return PACKS.find((p) => p.name === name) ?? null;
}

export interface PayfastConfig {
  merchantId: string;
  merchantKey: string;
  passphrase: string;
  sandbox: boolean;
}

export function payfastConfig(
  env: Record<string, string | undefined> = process.env,
): PayfastConfig | null {
  const merchantId = env["PAYFAST_MERCHANT_ID"];
  const merchantKey = env["PAYFAST_MERCHANT_KEY"];
  const passphrase = env["PAYFAST_PASSPHRASE"];
  if (!merchantId || !merchantKey || !passphrase) return null;
  return { merchantId, merchantKey, passphrase, sandbox: env["PAYFAST_SANDBOX"] === "true" };
}

export const payfastHost = (sandbox: boolean) =>
  sandbox ? "sandbox.payfast.co.za" : "www.payfast.co.za";

/** PHP urlencode: spaces as +, uppercase hex, and the characters encodeURIComponent leaves alone. */
export function pfEncode(v: string): string {
  return encodeURIComponent(v)
    .replace(/%20/g, "+")
    .replace(/[!'()*~]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());
}

/** Signature: the fields in the order given, urlencoded, passphrase appended, md5. Empty values are left out. */
export function pfSignature(fields: [string, string][], passphrase: string): string {
  const parts = fields
    .filter(([k, v]) => k !== "signature" && v !== "")
    .map(([k, v]) => `${k}=${pfEncode(v.trim())}`);
  if (passphrase) parts.push(`passphrase=${pfEncode(passphrase.trim())}`);
  return createHash("md5").update(parts.join("&")).digest("hex");
}

export const centsToAmount = (cents: number) => (cents / 100).toFixed(2);

export interface CheckoutInput {
  orderId: string;
  pack: { name: string; price: number; credits: number };
  siteUrl: string;
}

/** Fields for the hosted checkout form, signed. No personal information is sent: only the order and the amount. */
export function buildCheckout(cfg: PayfastConfig, input: CheckoutInput) {
  const base = input.siteUrl.replace(/\/$/, "");
  const fields: [string, string][] = [
    ["merchant_id", cfg.merchantId],
    ["merchant_key", cfg.merchantKey],
    ["return_url", `${base}/wallet?payment=success`],
    ["cancel_url", `${base}/wallet?payment=cancelled`],
    ["notify_url", `${base}/api/payfast/itn`],
    ["m_payment_id", input.orderId],
    ["amount", centsToAmount(Math.round(input.pack.price * 100))],
    ["item_name", `Puntr credits: ${input.pack.credits}`],
    ["custom_str1", "credits"],
  ];
  const signature = pfSignature(fields, cfg.passphrase);
  return {
    action: `https://${payfastHost(cfg.sandbox)}/eng/process`,
    fields: [...fields, ["signature", signature]] as [string, string][],
  };
}

export interface SubscriptionCheckoutInput {
  subscriptionId: string;
  amountCents: number;
  /** A discounted first month, charged at checkout. Renewals are always `amountCents`. */
  firstAmountCents?: number;
  siteUrl: string;
  /** First billing date, YYYY-MM-DD (South African date). PayFast charges the first month at checkout. */
  billingDate: string;
}

/**
 * Puntr Pro: a monthly PayFast subscription (frequency 3 = monthly, cycles 0 = until cancelled). Field order follows
 * PayFast's documented order, which the signature depends on. No personal information is sent.
 */
export function buildSubscriptionCheckout(cfg: PayfastConfig, input: SubscriptionCheckoutInput) {
  const base = input.siteUrl.replace(/\/$/, "");
  const amount = centsToAmount(input.amountCents);
  const fields: [string, string][] = [
    ["merchant_id", cfg.merchantId],
    ["merchant_key", cfg.merchantKey],
    ["return_url", `${base}/wallet?pro=success`],
    ["cancel_url", `${base}/wallet?pro=cancelled`],
    ["notify_url", `${base}/api/payfast/itn`],
    ["m_payment_id", input.subscriptionId],
    ["amount", centsToAmount(input.firstAmountCents ?? input.amountCents)],
    ["item_name", "Puntr Pro (monthly)"],
    ["custom_str1", "pro"],
    ["subscription_type", "1"],
    ["billing_date", input.billingDate],
    ["recurring_amount", amount],
    ["frequency", "3"],
    ["cycles", "0"],
  ];
  const signature = pfSignature(fields, cfg.passphrase);
  return {
    action: `https://${payfastHost(cfg.sandbox)}/eng/process`,
    fields: [...fields, ["signature", signature]] as [string, string][],
  };
}

export interface TopupSetupInput {
  orderId: string;
  pack: { name: string; price: number; credits: number };
  siteUrl: string;
}

/**
 * Auto top-up set-up: a normal pack purchase that also tokenises the card (subscription_type 2). PayFast returns the
 * token in the notification; later top-ups are ad hoc charges against it (see chargeAdhoc). No personal information is sent.
 */
export function buildTopupSetupCheckout(cfg: PayfastConfig, input: TopupSetupInput) {
  const base = input.siteUrl.replace(/\/$/, "");
  const fields: [string, string][] = [
    ["merchant_id", cfg.merchantId],
    ["merchant_key", cfg.merchantKey],
    ["return_url", `${base}/wallet?topup=success`],
    ["cancel_url", `${base}/wallet?topup=cancelled`],
    ["notify_url", `${base}/api/payfast/itn`],
    ["m_payment_id", input.orderId],
    ["amount", centsToAmount(Math.round(input.pack.price * 100))],
    ["item_name", `Puntr credits: ${input.pack.credits}`],
    ["custom_str1", "topup"],
    ["subscription_type", "2"],
  ];
  const signature = pfSignature(fields, cfg.passphrase);
  return {
    action: `https://${payfastHost(cfg.sandbox)}/eng/process`,
    fields: [...fields, ["signature", signature]] as [string, string][],
  };
}

/**
 * One ad hoc charge against a saved token (PayFast tokenisation). The amount is in cents. PayFast confirms the payment
 * with a normal notification carrying `m_payment_id`, so crediting stays in the ITN route and is idempotent there.
 * Returns true when PayFast accepted the request. Endpoint and signing follow PayFast's REST API; confirm in the sandbox.
 */
export async function chargeAdhoc(
  cfg: PayfastConfig,
  input: { token: string; amountCents: number; orderId: string; itemName: string },
  fetcher: typeof fetch = fetch,
  now: Date = new Date(),
): Promise<boolean> {
  const timestamp = now.toISOString().slice(0, 19);
  const headers = { "merchant-id": cfg.merchantId, version: "v1", timestamp };
  const body = {
    amount: String(input.amountCents),
    item_name: input.itemName,
    m_payment_id: input.orderId,
    custom_str1: "topup",
  };
  const signature = pfApiSignature({ ...headers, ...body }, cfg.passphrase);
  const url =
    `https://api.payfast.co.za/subscriptions/${encodeURIComponent(input.token)}/adhoc` +
    (cfg.sandbox ? "?testing=true" : "");
  const res = await fetcher(url, {
    method: "POST",
    headers: { ...headers, signature, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return res.ok;
}

/**
 * Signature for PayFast's REST API (subscriptions): all header and body values, keys sorted alphabetically,
 * urlencoded, with the passphrase included as a key, md5.
 */
export function pfApiSignature(params: Record<string, string>, passphrase: string): string {
  const all: Record<string, string> = { ...params, passphrase };
  const joined = Object.keys(all)
    .sort()
    .filter((k) => all[k] !== "")
    .map((k) => `${k}=${pfEncode(all[k]!.trim())}`)
    .join("&");
  return createHash("md5").update(joined).digest("hex");
}

/** Cancels a subscription at PayFast. Returns true when PayFast confirms. */
export async function cancelPayfastSubscription(
  cfg: PayfastConfig,
  token: string,
  fetcher: typeof fetch = fetch,
  now: Date = new Date(),
): Promise<boolean> {
  const timestamp = now.toISOString().slice(0, 19);
  const headers = { "merchant-id": cfg.merchantId, version: "v1", timestamp };
  const signature = pfApiSignature(headers, cfg.passphrase);
  const url =
    `https://api.payfast.co.za/subscriptions/${encodeURIComponent(token)}/cancel` +
    (cfg.sandbox ? "?testing=true" : "");
  const res = await fetcher(url, { method: "PUT", headers: { ...headers, signature } });
  return res.ok;
}

/** PayFast's published ITN source ranges (IPv4), plus the address its notification hosts w1w/w2w resolve to. */
const RANGES: [string, number][] = [
  ["197.97.145.144", 28],
  ["41.74.179.192", 27],
  ["102.216.36.0", 28],
  ["102.216.36.128", 28],
  ["144.126.193.139", 32],
  ["13.245.74.88", 32],
];
/** The hostnames PayFast's integration guide says notifications may come from. */
const ITN_HOSTS = ["www.payfast.co.za", "w1w.payfast.co.za", "w2w.payfast.co.za"];

type Resolver = (host: string) => Promise<string[]>;
const dnsResolve: Resolver = async (host) => (await import("node:dns/promises")).resolve4(host);

/** Static ranges first; otherwise the current addresses of PayFast's notification hosts, so a new IP is not refused. */
export async function isPayfastSource(
  ip: string | null | undefined,
  sandbox: boolean,
  resolve: Resolver = dnsResolve,
): Promise<boolean> {
  if (isPayfastIp(ip)) return true;
  if (!ip) return false;
  const hosts = sandbox ? [...ITN_HOSTS, "sandbox.payfast.co.za"] : ITN_HOSTS;
  const found = await Promise.all(hosts.map((h) => resolve(h).catch(() => [] as string[])));
  return found.some((ips) => ips.includes(ip));
}
const ipNum = (ip: string) => ip.split(".").reduce((n, p) => n * 256 + Number(p), 0);
export function isPayfastIp(ip: string | null | undefined): boolean {
  if (!ip || !/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) return false;
  const n = ipNum(ip);
  return RANGES.some(([base, bits]) => {
    const size = 2 ** (32 - bits);
    const start = Math.floor(ipNum(base) / size) * size;
    return n >= start && n < start + size;
  });
}

export interface ItnResult {
  ok: boolean;
  reason?: string;
  orderId?: string;
  pfPaymentId?: string;
  amountCents?: number;
  status?: string;
  /** "pro" or "credits" (custom_str1 set at checkout). */
  kind?: string;
  /** Subscription token, present on Pro ITNs. */
  token?: string;
}

/**
 * The string PayFast signs on a notification: every posted field before `signature`, in order, **including empty
 * ones**, urlencoded exactly as posted. (Checkout signatures leave empty fields out; notifications do not.)
 */
export function pfItnParamString(body: string): string {
  const parts: string[] = [];
  for (const [k, v] of new URLSearchParams(body)) {
    if (k === "signature") break;
    parts.push(`${k}=${pfEncode(v)}`);
  }
  return parts.join("&");
}

export function pfItnSignature(body: string, passphrase: string): string {
  const base = pfItnParamString(body);
  const signed = passphrase ? `${base}&passphrase=${pfEncode(passphrase.trim())}` : base;
  return createHash("md5").update(signed).digest("hex");
}

/** Local checks on an ITN body (signature, merchant, status, amount). The server postback is done by the route. */
export function checkItn(body: string, cfg: PayfastConfig): ItnResult {
  const fields = [...new URLSearchParams(body).entries()];
  const get = (k: string) => fields.find(([key]) => key === k)?.[1] ?? "";
  const sig = get("signature");
  if (!sig || pfItnSignature(body, cfg.passphrase) !== sig.toLowerCase())
    return { ok: false, reason: "bad_signature" };
  if (get("merchant_id") !== cfg.merchantId) return { ok: false, reason: "wrong_merchant" };
  const status = get("payment_status");
  const paid = status === "COMPLETE";
  const gross = Number(get("amount_gross") || "0");
  // Only a completed payment must carry an amount and a payment id; a cancellation notice need not.
  if (!Number.isFinite(gross) || gross < 0 || (paid && gross === 0))
    return { ok: false, reason: "bad_amount" };
  const orderId = get("m_payment_id");
  const pfPaymentId = get("pf_payment_id");
  if (!orderId || (paid && !pfPaymentId)) return { ok: false, reason: "missing_ids" };
  return {
    ok: true,
    orderId,
    pfPaymentId,
    amountCents: Math.round(gross * 100),
    status,
    kind: get("custom_str1") || "credits",
    token: get("token"),
  };
}

export const payfastValidateUrl = (sandbox: boolean) =>
  `https://${payfastHost(sandbox)}/eng/query/validate`;
