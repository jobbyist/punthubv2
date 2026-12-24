/** Quick top-up: one drawer, opened from anywhere with the shortfall and where it was asked for. */
import { PACKS } from "@/lib/economics";
import type { PuntAiMatch } from "@/lib/punt-ai-events";

export const TOPUP_EVENT = "puntr:topup:open";
const RETURN_KEY = "puntr:topup:return";

/** What the member was about to do. The sheet names it, prices it and brings them back to it. */
export const TOPUP_USES = {
  answer: 2,
  writeup: 2,
  meetings: 2,
  slip: 3,
  analysis: 4,
  drafts: 1,
} as const;
export type TopUpUse = keyof typeof TOPUP_USES;

export interface TopUpRequest {
  placement: string;
  use?: TopUpUse | undefined;
  /** A pack already chosen, on the Pricing page. */
  pack?: string | undefined;
  /** The PUNT AI question that is waiting, kept while the member pays. */
  question?: KeptQuestion | undefined;
  /** Credits still needed for the thing the member was doing. */
  need?: number | undefined;
}

export function openTopUp(request: TopUpRequest) {
  if (typeof window !== "undefined")
    window.dispatchEvent(new CustomEvent<TopUpRequest>(TOPUP_EVENT, { detail: request }));
}

/** The smallest pack that covers the shortfall; the largest if none does. */
export function packFor(need = 0): (typeof PACKS)[number]["name"] {
  return (PACKS.find((p) => p.credits >= need) ?? PACKS[PACKS.length - 1]!).name;
}

/** Only same-site paths are remembered. */
export function safeReturnPath(path: string | null): string | null {
  return path && /^\/(?!\/)[\w\-./]*$/.test(path) && path !== "/wallet" ? path : null;
}

export function rememberReturn(path: string) {
  try {
    window.sessionStorage.setItem(RETURN_KEY, path);
  } catch {
    /* storage blocked: the member lands on the Wallet */
  }
}

export function readReturn(): string | null {
  try {
    return safeReturnPath(window.sessionStorage.getItem(RETURN_KEY));
  } catch {
    return null;
  }
}

export type KeptQuestion = { text: string; match?: PuntAiMatch | undefined };
const QUESTION_KEY = "puntr:topup:question";

/** Holds the waiting question in this tab only, for the trip to PayFast and back. */
export function keepQuestion(question: KeptQuestion | null) {
  try {
    if (question) window.sessionStorage.setItem(QUESTION_KEY, JSON.stringify(question));
    else window.sessionStorage.removeItem(QUESTION_KEY);
  } catch {
    /* storage blocked: the member types it again */
  }
}

export function keptQuestion(): KeptQuestion | null {
  try {
    const value = JSON.parse(window.sessionStorage.getItem(QUESTION_KEY) ?? "null") as unknown;
    const text = (value as KeptQuestion | null)?.text;
    return typeof text === "string" && text ? (value as KeptQuestion) : null;
  } catch {
    return null;
  }
}
