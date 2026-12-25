export const PROJECT_RULE_CATEGORIES = [
  "brand",
  "copy",
  "legal",
  "database",
  "release",
  "process",
  "retroactive",
  "social",
] as const;
export const PROJECT_RULE_SEVERITIES = ["guardrail", "standard", "reminder"] as const;

export type ProjectRuleCategory = (typeof PROJECT_RULE_CATEGORIES)[number];
export type ProjectRuleSeverity = (typeof PROJECT_RULE_SEVERITIES)[number];

export interface ProjectRule {
  id: string;
  title: string;
  body: string;
  category: ProjectRuleCategory;
  severity: ProjectRuleSeverity;
  /** Only active rules bind. Inactive rules are recommendations waiting for the owner. */
  active: boolean;
  source: "owner" | "repo" | "recommended";
  decidedOn: string | null;
  sortOrder: number;
  updatedAt: string;
}

export type ProjectRuleInput = Pick<
  ProjectRule,
  "title" | "body" | "category" | "severity" | "active"
>;

export const CATEGORY_LABELS: Record<ProjectRuleCategory, string> = {
  brand: "Brand and design",
  copy: "Copy",
  legal: "Legal and privacy",
  database: "Database and pick log",
  release: "Releases",
  process: "Process",
  retroactive: "Retroactive updates",
  social: "Social and community",
};
