/** Quick top-up: one drawer, opened from anywhere with the shortfall and where it was asked for. */
import { PACKS } from "@/lib/economics";

export const TOPUP_EVENT = "puntr:topup:open";
const RETURN_KEY = "puntr:topup:return";

export interface TopUpRequest {
  placement: string;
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
