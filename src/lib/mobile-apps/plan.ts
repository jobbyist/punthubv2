/**
 * Admin > Mobile Apps: the native app plan (owner request, 19 Dec 2026). Android first through Google Play by
 * 31 Jan 2027, then iOS through the App Store before 31 Mar 2027, each released only after its gate in the
 * 13 Dec 2026 strategy report. Static, dated research; the tracker rows live in `mobile_app_plan_items`.
 */
import { NORTH_STAR_GATE, NORTH_STAR_GATE_DATE, PHASE_1_TARGETS, pct } from "@/lib/north-star";

export const PLAN_WRITTEN = "2026-12-19";
/** The owner's private Claude doc (opens only for the owner); the tab carries the plan for every admin. */
export const PLAN_DOC_URL = "https://claude.ai/artifact/YDJT4tgVnNgM9n2YNMqnZz";
export const PHASE_1_REVIEW_DATE = "2027-01-12";
export const ANDROID_TARGET_DATE = "2027-01-31";
export const IOS_TARGET_DATE = "2027-03-31";

export const PLAN_SUMMARY: string[] = [
  "Android: wrap the live Puntr PWA in a Trusted Web Activity (Bubblewrap). Web push, Google sign-in and every feature carry over. About 8 to 12 build days, mostly Play Billing and store-safe mode.",
  "iOS: a thin Capacitor shell around the live site with native push, Sign in with Apple, Apple in-app purchase and native touches, so Apple does not treat it as a repackaged website. About 10 to 15 build days, after the Android release.",
  "Gates: build and test now (cheap and reversible). Public Play release only at the 12 Jan Phase 1 review; App Store submission only after the 13 Mar gate.",
  "Store apps differ from the website in three ways: no bookmaker ads, affiliate links, booking codes or bookmaker names; credits, Pro and the Annual Pass through Google Play Billing and Apple in-app purchase instead of PayFast; official contest rules inside the app.",
];

export type ApproachRow = { option: string; android: string; ios: string; verdict: string };
export const APPROACH: ApproachRow[] = [
  {
    option: "Trusted Web Activity (Bubblewrap)",
    android:
      "Runs the site full screen in Chrome; web push, Google sign-in, cookies and the service worker carry over; Play Billing through the Digital Goods API.",
    ios: "Not available",
    verdict: "Use for Android",
  },
  {
    option: "Capacitor shell on the live site",
    android: "Works, but needs its own push, Google sign-in handling and billing plugin",
    ios: "Native push, Sign in with Apple, in-app purchase, share sheet, haptics",
    verdict: "Use for iOS",
  },
  {
    option: "Capacitor for both",
    android: "One codebase, but more Android work and a slower January",
    ios: "As above",
    verdict: "Revisit after 13 Mar",
  },
  {
    option: "React Native or a rebuild",
    android: "Months of work",
    ios: "Months of work",
    verdict: "No: against the freeze on new surfaces",
  },
];

export type ComplianceRule = { area: string; rule: string; action: string };
export const COMPLIANCE: ComplianceRule[] = [
  {
    area: "Bookmaker ads and odds",
    rule: "Google Play allows gambling ads only in apps without odds or score tracking that do not direct users to gambling. Apple reviewers treat odds plus betting links as real-money gaming (5.3.4).",
    action:
      "Store-safe mode: no bookmaker ads, affiliate links, booking codes, Bookmakers directory or bookmaker names; odds only as the scoring price.",
  },
  {
    area: "Payments",
    rule: "Play Billing is required for digital goods in South Africa (billing choice covers the UK, EEA, Australia, Japan and the US only). Apple 3.1.1 requires in-app purchase; 3.1.3(b) lets web purchases work if also sold in-app.",
    action:
      "Play Billing in the TWA and Apple in-app purchase, granted through the existing credit ledger and Pro entitlement. No PayFast links in the apps.",
  },
  {
    area: "Contests and prizes",
    rule: "Apple 5.3.1 and 5.3.2: contests sponsored by the developer, official rules in the app saying Apple is not a sponsor. Google: official rules in the app with fixed winners, deadline and prize date.",
    action:
      "In-app rules page; free entry; Pro and credits never raise prize chances or PuntPoints earnings.",
  },
  {
    area: "Sign-in",
    rule: "Apple 4.8: apps offering Google sign-in must also offer an equal option such as Sign in with Apple. Google blocks its sign-in in embedded web views.",
    action:
      "Sign in with Apple on iOS; Google sign-in opens in the system browser and returns through a universal link.",
  },
  {
    area: "Age rating and privacy",
    rule: "Adults-only rating; Play Data safety form and an account deletion web page; Apple privacy label and in-app deletion (already built).",
    action:
      "Privacy notice names Google, Apple and Firebase; legal changelog entry for attorney review.",
  },
  {
    area: "Minimum functionality",
    rule: "Apple 4.2: an app must offer more than a repackaged website.",
    action:
      "Native push, Sign in with Apple, in-app purchase, share sheet, haptics; a league-rank widget in reserve.",
  },
  {
    area: "Who submits",
    rule: "Apple 5.1.1(ix): apps in regulated fields such as gambling should come from a legal entity. Play personal accounts created after Nov 2023 must run a 12-tester, 14-day closed test.",
    action: "Submit both apps under Puntr (Pty) Ltd with a D-U-N-S number.",
  },
];

export type RiskRow = { risk: string; likelihood: string; mitigation: string };
export const RISKS: RiskRow[] = [
  {
    risk: "WAP gate not met by 12 Jan",
    likelihood: "High on current numbers",
    mitigation: "Keep the app in closed testing with league captains; decide a fallback threshold.",
  },
  {
    risk: "Play rejects the app over gambling content",
    likelihood: "Medium",
    mitigation: "Store-safe mode and clear review notes.",
  },
  {
    risk: "Apple classifies Puntr as real-money gaming (5.3.4)",
    likelihood: "Medium",
    mitigation:
      "Store-safe mode, in-app rules with the Apple disclaimer, review note, App Review consultation.",
  },
  {
    risk: "Apple rejects it as a repackaged website (4.2)",
    likelihood: "Medium",
    mitigation:
      "Native push, Sign in with Apple, in-app purchase, share sheet, haptics; widget in reserve.",
  },
  {
    risk: "D-U-N-S takes the full 30 days",
    likelihood: "Medium",
    mitigation: "Apply this week; fallback is a personal Play account plus the 14-day closed test.",
  },
  {
    risk: "Play Billing work overruns",
    likelihood: "Medium",
    mitigation: "First Android release with purchases hidden in the app.",
  },
  {
    risk: "Founder time pulled from the core loop",
    likelihood: "Medium",
    mitigation: "Fixed scope; no app-only features before 13 Mar.",
  },
];

export const ITEM_KINDS = ["decision", "account", "gate", "step"] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];
export const KIND_LABEL: Record<ItemKind, string> = {
  decision: "Decisions",
  account: "Accounts and fees",
  gate: "Gates",
  step: "Build steps",
};

export const PLATFORMS = ["android", "ios", "both"] as const;
export type Platform = (typeof PLATFORMS)[number];
export const PLATFORM_LABEL: Record<Platform, string> = {
  android: "Android",
  ios: "iOS",
  both: "Both",
};

export const STATUSES = ["todo", "in_progress", "blocked", "done", "skipped"] as const;
export type ItemStatus = (typeof STATUSES)[number];
export const STATUS_LABEL: Record<ItemStatus, string> = {
  todo: "To do",
  in_progress: "In progress",
  blocked: "Blocked",
  done: "Done",
  skipped: "Skipped",
};

export type PlanItem = {
  id: string;
  kind: ItemKind;
  platform: Platform;
  title: string;
  detail: string | null;
  owner: "owner" | "claude";
  status: ItemStatus;
  decision: string | null;
  notes: string | null;
  due_on: string | null;
  sort: number;
  updated_at: string;
};

/** Items that apply to a platform view: "both" items show under Android and iOS too. */
export function itemsFor(items: PlanItem[], platform: Platform | "all"): PlanItem[] {
  if (platform === "all") return items;
  return items.filter((i) => i.platform === platform || i.platform === "both");
}

export function progress(items: PlanItem[]): { done: number; open: number; total: number } {
  const counted = items.filter((i) => i.status !== "skipped");
  const done = counted.filter((i) => i.status === "done").length;
  return { done, open: counted.length - done, total: counted.length };
}

/** Open items past their due date (SAST calendar day). */
export function isOverdue(item: PlanItem, todayIso: string): boolean {
  return (
    item.due_on !== null &&
    item.due_on < todayIso &&
    item.status !== "done" &&
    item.status !== "skipped"
  );
}

export type GateInput = {
  lastCompleteWap: number;
  humans: number;
  activated: number;
  matured: number;
  privateLeagues: number;
  pushSubscribers: number;
  w1Any: number;
  w1Cohort: number;
  w4Any: number;
  w4Cohort: number;
};

export type GateCheck = {
  label: string;
  actual: number | null;
  target: number;
  unit: "" | "%";
  met: boolean | null;
};

function check(label: string, actual: number | null, target: number, unit: "" | "%"): GateCheck {
  return { label, actual, target, unit, met: actual === null ? null : actual >= target };
}

/** Phase 1 review (12 Jan 2027), which unlocks the public Google Play release. */
export function phase1Checks(g: GateInput): GateCheck[] {
  return [
    check("Weekly Active Predictors (last full week)", g.lastCompleteWap, PHASE_1_TARGETS.wap, ""),
    check("Cumulative human sign-ups", g.humans, PHASE_1_TARGETS.cumulativeSignups, ""),
    check("Activation", pct(g.activated, g.matured), PHASE_1_TARGETS.activationPct, "%"),
    check("Private leagues", g.privateLeagues, PHASE_1_TARGETS.privateLeagues, ""),
    check("Push subscribers", g.pushSubscribers, PHASE_1_TARGETS.pushSubscribers, ""),
    check("W1 retention", pct(g.w1Any, g.w1Cohort), PHASE_1_TARGETS.w1Pct, "%"),
  ];
}

/** 13 Mar 2027 gate, which unlocks the App Store submission. */
export function marchGateChecks(g: GateInput): GateCheck[] {
  return [
    check(
      "Weekly Active Predictors (last full week)",
      g.lastCompleteWap,
      NORTH_STAR_GATE.scale,
      "",
    ),
    check("W4 retention", pct(g.w4Any, g.w4Cohort), NORTH_STAR_GATE.w4, "%"),
  ];
}

/** A gate is met only when every check is met; any check without data keeps it unmet. */
export function gateMet(checks: GateCheck[]): boolean {
  return checks.every((c) => c.met === true);
}

export { NORTH_STAR_GATE_DATE };
