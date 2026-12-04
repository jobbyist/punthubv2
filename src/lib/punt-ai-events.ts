/** Opens the PUNT AI panel from anywhere, optionally with a question typed in. */
export const PUNT_AI_OPEN_EVENT = "puntr:punt-ai-open";

export function openPuntAi(question?: string) {
  window.dispatchEvent(new CustomEvent(PUNT_AI_OPEN_EVENT, { detail: { question } }));
}
