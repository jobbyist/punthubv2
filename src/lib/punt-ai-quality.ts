export function fillQuestion(question: string, home: string, away: string): string {
  return question
    .replaceAll("{home}", home.trim() || "{home}")
    .replaceAll("{away}", away.trim() || "{away}");
}

export const needsTeams = (question: string) => /\{(home|away)\}/.test(question);

/** Whether a stored question is this checklist question, with any team names filled in. */
export function matchesQuestion(template: string, asked: string): boolean {
  const clean = (value: string) => value.trim().toLowerCase().replace(/\s+/g, " ");
  const pattern = clean(template)
    .split(/\{(?:home|away)\}/)
    .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join(".+");
  return new RegExp(`^${pattern}$`).test(clean(asked));
}
