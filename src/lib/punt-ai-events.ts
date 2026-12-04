/** Opens the PUNT AI panel from anywhere. With `send`, the question is asked as soon as the chat is ready. */
export const PUNT_AI_OPEN_EVENT = "puntr:punt-ai-open";

export type PuntAiOpenDetail = { question?: string | undefined; send?: boolean | undefined };

export function openPuntAi(question?: string, send = false) {
  window.dispatchEvent(
    new CustomEvent<PuntAiOpenDetail>(PUNT_AI_OPEN_EVENT, { detail: { question, send } }),
  );
}
