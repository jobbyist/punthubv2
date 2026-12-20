import {
  Activity,
  BarChart3,
  BrainCircuit,
  Building2,
  CalendarDays,
  ChartNoAxesCombined,
  CircleDollarSign,
  ClipboardList,
  FileText,
  Gamepad2,
  Gauge,
  Handshake,
  LayoutDashboard,
  Megaphone,
  Network,
  Package,
  PlugZap,
  ShieldCheck,
  Trophy,
  UsersRound,
  type LucideIcon,
} from "lucide-react";

export type AdminWorkspacePath =
  | "/admin/"
  | "/admin/members"
  | "/admin/growth"
  | "/admin/football"
  | "/admin/punt-ai"
  | "/admin/product"
  | "/admin/platform"
  | "/admin/security";

export interface AdminNavigationItem {
  label: string;
  description: string;
  to: AdminWorkspacePath;
  icon: LucideIcon;
  keywords: string[];
}

export const ADMIN_NAVIGATION: AdminNavigationItem[] = [
  {
    label: "Dashboard",
    description: "Analytics baseline and workspace overview",
    to: "/admin/",
    icon: LayoutDashboard,
    keywords: ["overview", "analytics", "metrics", "home"],
  },
  {
    label: "Members & Community",
    description: "Members, moderation, communication and support",
    to: "/admin/members",
    icon: UsersRound,
    keywords: ["users", "waitlist", "notifications", "email", "reports", "feedback", "responsible play"],
  },
  {
    label: "Marketing & Growth",
    description: "Campaigns, content, partnerships and acquisition",
    to: "/admin/growth",
    icon: Megaphone,
    keywords: ["marketing", "campaigns", "newsroom", "social", "ambassadors", "affiliates", "NPI"],
  },
  {
    label: "Football Operations",
    description: "Fixtures, verified data, PFIE jobs and settlement",
    to: "/admin/football",
    icon: Trophy,
    keywords: ["fixtures", "scores", "PFIE", "settlement", "standings", "football"],
  },
  {
    label: "PUNT AI",
    description: "AI product controls, quality and learning governance",
    to: "/admin/punt-ai",
    icon: BrainCircuit,
    keywords: ["AI", "learning", "synthetic", "quality", "evaluation", "predictions"],
  },
  {
    label: "Product & Engagement",
    description: "Rewards, quests, identity and bookmaker ecosystem",
    to: "/admin/product",
    icon: Gamepad2,
    keywords: ["rewards", "quests", "draw", "identity", "bookmakers", "comparisons", "logos"],
  },
  {
    label: "Platform & Integrations",
    description: "System health, releases, quotas and integrations",
    to: "/admin/platform",
    icon: Network,
    keywords: ["system", "service status", "API", "mobile apps", "release", "integrations"],
  },
  {
    label: "Administration & Security",
    description: "Audit trail, internal documentation and governance",
    to: "/admin/security",
    icon: ShieldCheck,
    keywords: ["security", "audit", "action log", "documents", "project rules"],
  },
];

export const ADMIN_LEGACY_ROUTE: Record<string, AdminWorkspacePath> = {
  system: "/admin/platform",
  release: "/admin/platform",
  serviceStatus: "/admin/platform",
  analytics: "/admin/",
  apiUsage: "/admin/platform",
  platformUpdates: "/admin/platform",
  projectRules: "/admin/security",
  synthetic: "/admin/punt-ai",
  pfieLearning: "/admin/punt-ai",
  puntAi: "/admin/punt-ai",
  log: "/admin/security",
  users: "/admin/members",
  waitlist: "/admin/members",
  notifications: "/admin/members",
  emails: "/admin/members",
  reports: "/admin/members",
  feedback: "/admin/members",
  responsiblePlay: "/admin/members",
  newsroom: "/admin/growth",
  socialMedia: "/admin/growth",
  npi: "/admin/growth",
  campaigns: "/admin/growth",
  marketing: "/admin/growth",
  annualPass: "/admin/growth",
  affiliates: "/admin/growth",
  endorsements: "/admin/growth",
  growth: "/admin/growth",
  popups: "/admin/growth",
  draw: "/admin/product",
  bookmakers: "/admin/product",
  comparisons: "/admin/product",
  fixtures: "/admin/football",
  settlement: "/admin/football",
  identity: "/admin/product",
  rewards: "/admin/product",
  quests: "/admin/product",
  logos: "/admin/product",
  translations: "/admin/product",
  documents: "/admin/security",
  mobileApps: "/admin/platform",
};

export function getAdminLegacyRoute(tab: string): AdminWorkspacePath {
  return ADMIN_LEGACY_ROUTE[tab] ?? "/admin/";
}

export function isAdminNavigationPath(pathname: string, to: AdminWorkspacePath): boolean {
  const normalized = pathname === "/admin" ? "/admin/" : pathname;
  return normalized === to;
}
