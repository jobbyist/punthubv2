/** Opens PUNT AI from anywhere. With `send`, the question is asked as soon as the chat is ready. */
export const PUNT_AI_OPEN_EVENT = "puntr:punt-ai-open";

/** The match a chat is about. With one, PUNT AI opens as a match sheet with its own thread. */
export type PuntAiMatch = {
  id: string;
  home: string;
  away: string;
  competition: string;
  kickoffAt: string;
};

export type PuntAiOpenDetail = {
  question?: string | undefined;
  send?: boolean | undefined;
  match?: PuntAiMatch | undefined;
};

export function openPuntAi(question?: string, send = false, match?: PuntAiMatch) {
  window.dispatchEvent(
    new CustomEvent<PuntAiOpenDetail>(PUNT_AI_OPEN_EVENT, { detail: { question, send, match } }),
  );
}

// The match on the page being viewed, so the PUNT AI tab can open on it.
let pageMatch: PuntAiMatch | null = null;

export function setPuntAiPageMatch(match: PuntAiMatch | null) {
  pageMatch = match;
}

export function puntAiPageMatch(): PuntAiMatch | null {
  return pageMatch;
}
