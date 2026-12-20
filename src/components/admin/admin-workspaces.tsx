import { Link } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import { getAdminLegacyRoute } from "@/lib/admin-navigation";
import { ArrowUpRight, BarChart3, UsersRound, Megaphone, Trophy, BrainCircuit, Gamepad2, Network, ShieldCheck } from "lucide-react";

import { AdminWorkspaceFrame, AdminWorkspaceTabs } from "@/components/admin/admin-workspace-frame";
import {
  FixturesTab,
  ReportsTab,
  SettlementTab,
  UsersTab,
  WaitlistTab,
} from "@/components/admin/admin-tabs";
import { AffiliatesTab } from "@/components/admin/affiliates-admin";
import { AnnualPassTab } from "@/components/admin/annual-pass-admin";
import { CampaignsTab } from "@/components/admin/campaigns-admin";
import { ComparisonsTab } from "@/components/admin/comparisons-admin";
import { MobileAppsTab } from "@/components/admin/mobile-apps-admin";
import { IdentityTab } from "@/components/admin/identity-admin";
import { MembersTab } from "@/components/admin/members-admin";
import { NewsroomTab } from "@/components/admin/newsroom-admin";
import { SocialMediaAdminTab } from "@/components/admin/social-media-admin";
import { EmailsAdmin } from "@/components/admin/emails-admin";
import { NotificationsHub } from "@/components/admin/notifications-hub";
import { ActionLogTab, AnalyticsTab, SystemTab } from "@/components/admin/system-admin";
import { TeamFollowsPanel } from "@/components/admin/team-follows-admin";
import { GrowthTab } from "@/components/admin/growth-admin";
import { PopupsTab } from "@/components/admin/popups-admin";
import { ReleaseControlTab } from "@/components/admin/release-control-admin";
import { PracticeDrawTab } from "@/components/admin/practice-draw-admin";
import { SyntheticExperimentTab } from "@/components/admin/synthetic-experiment-admin";
import { PfieLearningTab } from "@/components/admin/pfie-learning-admin";
import { PfieOperationsTab } from "@/components/admin/pfie-operations-admin";
import { ApiUsageTab } from "@/components/admin/api-usage-admin";
import { PlatformUpdatesTab } from "@/components/admin/platform-updates-admin";
import { ProjectRulesTab } from "@/components/admin/project-rules-admin";
import { MarketingCommandCentreTab } from "@/components/admin/marketing-command-centre";
import { AdminInternalDocumentsTab } from "@/components/admin/internal-documents-admin";
import { AdminResponsiblePlayTab } from "@/components/responsible-play-controls";
import { NpiAdminTab } from "@/components/admin/npi-admin";
import { NpiWaitlistCard } from "@/components/admin/npi-waitlist-card";
import { EndorsementsTab } from "@/components/admin/endorsements-admin";
import { LogosTab } from "@/components/admin/logos-admin";
import { QuestsTab } from "@/components/admin/quests-admin";
import { RewardsTab } from "@/components/admin/rewards-admin";
import { TranslationsTab } from "@/components/admin/translations-admin";
import { BookmakerComplianceTab } from "@/components/admin/bookmaker-compliance-admin";
import { FeedbackOperationsTab } from "@/components/admin/feedback-operations-admin";
import { PuntAiAdmin } from "@/components/admin/punt-ai-admin";
import { ServiceStatusAdmin } from "@/components/admin/service-status-admin";

function QuickLink({
  to,
  title,
  description,
  icon: Icon,
}: {
  to: "/admin/members" | "/admin/growth" | "/admin/football" | "/admin/punt-ai" | "/admin/product" | "/admin/platform" | "/admin/security";
  title: string;
  description: string;
  icon: LucideIcon;
}) {
  return (
    <Link
      to={to}
      className="group flex min-h-28 items-start gap-3 rounded-xl border border-border bg-card/70 p-4 transition duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:bg-primary/[0.035] hover:shadow-lg hover:shadow-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <Icon className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold tracking-tight">{title}</span>
        <span className="mt-1 block text-xs leading-5 text-muted-foreground">{description}</span>
      </span>
      <ArrowUpRight className="size-4 shrink-0 text-muted-foreground transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" />
    </Link>
  );
}

export function AdminDashboardWorkspace() {
  return (
    <AdminWorkspaceFrame
      title="Dashboard"
      description="Your admin starting point. Existing analytics remain available here while the comprehensive operational dashboard is delivered in Phase 2."
    >
      <section className="rounded-2xl border border-primary/20 bg-primary/[0.035] p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <BarChart3 className="size-5" />
          </span>
          <div>
            <h2 className="font-semibold tracking-tight">Analytics baseline</h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              The existing product analytics and team-follow reporting are retained below. Cross-functional
              operational KPIs, source freshness and a prioritised action centre are the next dashboard phase.
            </p>
          </div>
        </div>
      </section>
      <AnalyticsTab />
      <TeamFollowsPanel />
      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-bold tracking-tight">Workspaces</h2>
          <p className="text-sm text-muted-foreground">Jump directly into a focused area of the platform.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <QuickLink to="/admin/members" title="Members & Community" description="Member lifecycle, moderation and support." icon={UsersRound} />
          <QuickLink to="/admin/growth" title="Marketing & Growth" description="Campaigns, content and partnerships." icon={Megaphone} />
          <QuickLink to="/admin/football" title="Football Operations" description="Fixtures, PFIE and settlement." icon={Trophy} />
          <QuickLink to="/admin/punt-ai" title="PUNT AI" description="AI quality and learning governance." icon={BrainCircuit} />
          <QuickLink to="/admin/product" title="Product & Engagement" description="Rewards, identity and bookmaker tools." icon={Gamepad2} />
          <QuickLink to="/admin/platform" title="Platform & Integrations" description="Health, quotas and releases." icon={Network} />
          <QuickLink to="/admin/security" title="Administration & Security" description="Audit history and internal governance." icon={ShieldCheck} />
        </div>
      </section>
    </AdminWorkspaceFrame>
  );
}

export function MembersWorkspace() {
  return (
    <AdminWorkspaceFrame title="Members & Community" description="Manage member records, access, moderation, communication and support operations. Existing workflows retain their current business rules.">
      <AdminWorkspaceTabs sections={[
        { value: "members", label: "Members & access", content: <><div className="rounded-xl border border-primary/20 bg-primary/[0.035] p-4"><h2 className="font-semibold">Member directory & access</h2><p className="mt-1 text-sm text-muted-foreground">Search members, review account status and perform authorised member administration.</p></div><MembersTab /><UsersTab /></> },
        { value: "waitlists", label: "Waitlists", content: <><div><h2 className="text-lg font-bold tracking-tight">Waitlists & early access</h2><p className="text-sm text-muted-foreground">NPI and early-access audiences remain distinct workflows.</p></div><NpiWaitlistCard /><WaitlistTab /></> },
        { value: "communications", label: "Communications", content: <><div><h2 className="text-lg font-bold tracking-tight">Communication centre</h2><p className="text-sm text-muted-foreground">In-app, web-push and email tools retain their individual audience and consent policies.</p></div><NotificationsHub /><EmailsAdmin /></> },
        { value: "support", label: "Support & safety", content: <><div><h2 className="text-lg font-bold tracking-tight">Member support & safety</h2><p className="text-sm text-muted-foreground">Review reports, feedback and Responsible Play requests.</p></div><ReportsTab /><FeedbackOperationsTab /><AdminResponsiblePlayTab /></> },
      ]} />
    </AdminWorkspaceFrame>
  );
}

export function GrowthWorkspace() {
  return (
    <AdminWorkspaceFrame title="Marketing & Growth" description="One operating space for acquisition, campaigns, content distribution, partnerships and retention. The Marketing Command Centre remains the canonical source for marketing operations.">
      <AdminWorkspaceTabs sections={[
        { value: "command-centre", label: "Command Centre", content: <MarketingCommandCentreTab /> },
        { value: "content", label: "Content & campaigns", content: <><div><h2 className="text-lg font-bold tracking-tight">Specialist content & campaign tools</h2><p className="text-sm text-muted-foreground">Existing editorial and campaign workflows are retained pending the overlap audit; no records or capabilities are retired in this phase.</p></div><CampaignsTab /><NewsroomTab /><SocialMediaAdminTab /><NpiAdminTab /></> },
        { value: "partnerships", label: "Partnerships & retention", content: <><div><h2 className="text-lg font-bold tracking-tight">Partnerships & retention</h2><p className="text-sm text-muted-foreground">Manage commercial relationships, affiliate activity and member growth programmes.</p></div><AffiliatesTab /><AnnualPassTab /><EndorsementsTab /><GrowthTab /><PopupsTab /></> },
      ]} />
    </AdminWorkspaceFrame>
  );
}

export function FootballWorkspace() {
  return (
    <AdminWorkspaceFrame title="Football Operations" description="Manage the verified football-data lifecycle: fixtures, PFIE ingestion, source review, standings and settlement.">
      <AdminWorkspaceTabs sections={[
        { value: "fixtures", label: "Fixtures & data", content: <><div><h2 className="text-lg font-bold tracking-tight">Fixtures & source data</h2><p className="text-sm text-muted-foreground">Fixture management and import tools.</p></div><FixturesTab /></> },
        { value: "pfie", label: "PFIE operations", content: <><div><h2 className="text-lg font-bold tracking-tight">PFIE ingestion operations</h2><p className="text-sm text-muted-foreground">Job health, source observations and data refresh operations.</p></div><PfieOperationsTab /></> },
        { value: "settlement", label: "Settlement", content: <><div><h2 className="text-lg font-bold tracking-tight">Settlement</h2><p className="text-sm text-muted-foreground">Settlement queue, corrections and SLA visibility.</p></div><SettlementTab /></> },
      ]} />
    </AdminWorkspaceFrame>
  );
}

export function PuntAiWorkspace() {
  return (
    <AdminWorkspaceFrame title="PUNT AI" description="Operate the member-facing AI experience and inspect quality and learning governance without conflating AI behaviour with the underlying football-data pipeline.">
      <AdminWorkspaceTabs sections={[
        { value: "product", label: "PUNT AI operations", content: <PuntAiAdmin /> },
        { value: "learning", label: "Learning & evaluation", content: <><div><h2 className="text-lg font-bold tracking-tight">Learning & evaluation governance</h2><p className="text-sm text-muted-foreground">Real, consented member activity remains the primary behavioural learning source. Synthetic QA and unverified forecast research remain isolated from training data.</p></div><PfieLearningTab /><SyntheticExperimentTab /></> },
      ]} />
    </AdminWorkspaceFrame>
  );
}

export function ProductWorkspace() {
  return (
    <AdminWorkspaceFrame title="Product & Engagement" description="Configure member engagement mechanics, identity, brand assets, localisation and bookmaker ecosystem experiences.">
      <AdminWorkspaceTabs sections={[
        { value: "engagement", label: "Engagement", content: <><div><h2 className="text-lg font-bold tracking-tight">Member engagement</h2></div><RewardsTab /><QuestsTab /><PracticeDrawTab /></> },
        { value: "experience", label: "Identity & experience", content: <><div><h2 className="text-lg font-bold tracking-tight">Identity & experience</h2></div><IdentityTab /><LogosTab /><TranslationsTab /></> },
        { value: "bookmakers", label: "Bookmaker ecosystem", content: <><div><h2 className="text-lg font-bold tracking-tight">Bookmaker ecosystem</h2><p className="text-sm text-muted-foreground">Editorial comparison and compliance workflows remain distinct pending the overlap audit.</p></div><BookmakerComplianceTab /><ComparisonsTab /></> },
      ]} />
    </AdminWorkspaceFrame>
  );
}

export function PlatformWorkspace() {
  return (
    <AdminWorkspaceFrame title="Platform & Integrations" description="Monitor service health, provider limits, application releases, integrations and platform operations.">
      <AdminWorkspaceTabs sections={[
        { value: "health", label: "Health & system", content: <><ServiceStatusAdmin /><SystemTab /></> },
        { value: "integrations", label: "Integrations & quotas", content: <><ApiUsageTab /><MobileAppsTab /></> },
        { value: "releases", label: "Releases & updates", content: <><ReleaseControlTab onOpenTab={(tab) => { window.location.assign(getAdminLegacyRoute(tab)); }} /><PlatformUpdatesTab /></> },
      ]} />
    </AdminWorkspaceFrame>
  );
}

export function SecurityWorkspace() {
  return (
    <AdminWorkspaceFrame title="Administration & Security" description="Review privileged changes, internal operating rules and documentation. High-impact controls remain protected by their existing server-side authorization and audit requirements.">
      <AdminWorkspaceTabs sections={[
        { value: "audit", label: "Audit trail", content: <ActionLogTab /> },
        { value: "governance", label: "Governance & docs", content: <><ProjectRulesTab /><AdminInternalDocumentsTab /></> },
      ]} />
    </AdminWorkspaceFrame>
  );
}
