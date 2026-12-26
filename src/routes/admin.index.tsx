import { createFileRoute } from "@tanstack/react-router";
import { NpiAdminTab } from "@/components/admin/npi-admin";
import { NpiWaitlistCard } from "@/components/admin/npi-waitlist-card";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { RequireMember } from "@/components/account-gate";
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
import { MessagesAdminTab } from "@/components/admin/messages-admin";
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
import { NotificationBanner } from "@/components/admin/launch-panel";
import { SyntheticExperimentTab } from "@/components/admin/synthetic-experiment-admin";
import { PfieLearningTab } from "@/components/admin/pfie-learning-admin";
import { PfieOperationsTab } from "@/components/admin/pfie-operations-admin";
import { ApiUsageTab } from "@/components/admin/api-usage-admin";
import { PlatformUpdatesTab } from "@/components/admin/platform-updates-admin";
import { ProjectRulesTab } from "@/components/admin/project-rules-admin";
import { MarketingCommandCentreTab } from "@/components/admin/marketing-command-centre";
import { AdminInternalDocumentsTab } from "@/components/admin/internal-documents-admin";
import { PilotMoneyAdmin } from "@/components/admin/arena-story/pilot-money-admin";
import { StoryStudioAdmin } from "@/components/admin/arena-story/story-studio-admin";
import { FantasyArenaAccessAdmin } from "@/components/admin/fantasy-arena-access-admin";
import { FantasyArenaControlAdmin } from "@/components/admin/fantasy-arena-control-admin";
import { FantasyArenaCardsAdmin } from "@/components/admin/fantasy-arena-cards-admin";
import { FantasyArenaPilotAdmin } from "@/components/admin/fantasy-arena-pilot-admin";
import { FantasyArenaManageAdmin } from "@/components/admin/fantasy-arena-manage-admin";
import { FantasyArenaAdminTab } from "@/components/admin/fantasy-arena-documents-admin";
import { AdminResponsiblePlayTab } from "@/components/responsible-play-controls";
import { EndorsementsTab } from "@/components/admin/endorsements-admin";
import { LogosTab } from "@/components/admin/logos-admin";
import { QuestsTab } from "@/components/admin/quests-admin";
import { RewardsTab } from "@/components/admin/rewards-admin";
import { TranslationsTab } from "@/components/admin/translations-admin";
import { BookmakerComplianceTab } from "@/components/admin/bookmaker-compliance-admin";
import { FeedbackOperationsTab } from "@/components/admin/feedback-operations-admin";
import { PuntAiAdmin } from "@/components/admin/punt-ai-admin";
import { PuntAiMark } from "@/components/punt-ai-logo";
import { MarketFeaturesAdmin } from "@/components/admin/market-features-admin";
import { ServiceStatusAdmin } from "@/components/admin/service-status-admin";
import { useSession } from "@/components/session";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const Route = createFileRoute("/admin/")({
  validateSearch: (s: Record<string, unknown>): { tab?: string } =>
    typeof s["tab"] === "string" ? { tab: s["tab"] } : {},
  head: () => ({
    meta: [{ title: "Admin | Puntr" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  component: Admin,
});

const TAB_GROUPS = [
  {
    label: "Overview",
    items: [
      "system",
      "release",
      "serviceStatus",
      "analytics",
      "apiUsage",
      "platformUpdates",
      "projectRules",
      "synthetic",
      "pfieLearning",
      "puntAi",
      "log",
    ],
  },
  {
    label: "Community",
    items: [
      "users",
      "waitlist",
      "notifications",
      "emails",
      "reports",
      "messages",
      "feedback",
      "responsiblePlay",
    ],
  },
  {
    label: "Growth & partnerships",
    items: [
      "newsroom",
      "socialMedia",
      "npi",
      "campaigns",
      "marketing",
      "annualPass",
      "affiliates",
      "endorsements",
      "growth",
      "popups",
      "draw",
      "bookmakers",
      "comparisons",
    ],
  },
  {
    label: "Products",
    items: ["fantasyArena", "marketFeatures"],
  },
  {
    label: "Platform",
    items: [
      "fixtures",
      "settlement",
      "identity",
      "rewards",
      "quests",
      "logos",
      "translations",
      "documents",
      "mobileApps",
    ],
  },
] as const;

/** The database and every server function re-check the role; hiding the UI is only a convenience. */
function Admin() {
  const { t } = useTranslation("admin");
  const { isAdmin } = useSession();
  // `/admin?tab=messages` (the bell for a new report) opens that section.
  const { tab: linked } = Route.useSearch();
  const items: readonly string[] = TAB_GROUPS.flatMap((group) => group.items);
  const [tab, setTab] = useState<string>(linked && items.includes(linked) ? linked : "system");
  const activeTab = TAB_GROUPS.flatMap((group) => group.items).find((item) => item === tab);

  return (
    <RequireMember>
      {() => (
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:py-10">
          <header className="mb-7 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                Puntr / Control centre
              </p>
              <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">{t("title")}</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Manage members, operations, partnerships and platform settings.
              </p>
            </div>
            <a
              href="/admin/founding-hq"
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-primary/25 bg-primary/5 px-4 text-sm font-semibold text-primary shadow-sm transition hover:border-primary/40 hover:bg-primary/10"
            >
              Founding HQ <span aria-hidden="true">↗</span>
            </a>
            {isAdmin && (
              <a
                href="/dev"
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-semibold text-foreground shadow-sm transition hover:border-primary/40 hover:bg-muted"
              >
                Dev workspace <span aria-hidden="true">↗</span>
              </a>
            )}
          </header>

          {!isAdmin ? (
            <p className="mt-4 text-sm text-muted-foreground">{t("forbidden")}</p>
          ) : (
            <>
              <NotificationBanner onOpenAudience={() => setTab("waitlist")} onOpenTab={setTab} />
              <Tabs
                orientation="vertical"
                value={tab}
                onValueChange={setTab}
                className="mt-6 grid min-w-0 gap-5 lg:grid-cols-[230px_minmax(0,1fr)] lg:items-start"
              >
                <div className="min-w-0">
                  <label htmlFor="admin-section-select" className="sr-only">
                    Choose an admin section
                  </label>
                  <select
                    id="admin-section-select"
                    value={tab}
                    onChange={(event) => setTab(event.target.value)}
                    className="h-11 w-full rounded-xl border border-border bg-card px-3 text-sm shadow-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15 lg:hidden"
                  >
                    {TAB_GROUPS.map((group) => (
                      <optgroup key={group.label} label={group.label}>
                        {group.items.map((key) => (
                          <option key={key} value={key}>
                            {key === "pfieLearning"
                              ? "PFIE Operations & Learning"
                              : key === "serviceStatus"
                                ? "Service Status"
                                : key === "documents"
                                  ? "Internal documents"
                                  : key === "responsiblePlay"
                                    ? "Responsible Play"
                                    : key === "socialMedia"
                                      ? "Social Media"
                                      : t(`tabs.${key}`)}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>

                  <aside className="hidden lg:sticky lg:top-4 lg:block lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto">
                    <TabsList
                      aria-label="Admin sections"
                      className="flex h-auto w-full flex-col items-stretch gap-2 rounded-2xl border border-border bg-card p-3 shadow-sm"
                    >
                      {TAB_GROUPS.map((group) => (
                        <details
                          key={group.label}
                          open={group.items.some((item) => item === tab)}
                          className="group space-y-1"
                        >
                          <summary className="flex cursor-pointer list-none items-center justify-between rounded-lg px-3 py-2 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground hover:bg-muted/60">
                            {group.label}
                            <span
                              aria-hidden="true"
                              className="text-xs transition-transform group-open:rotate-90"
                            >
                              ›
                            </span>
                          </summary>
                          <div className="space-y-1 pb-1">
                            {group.items.map((key) => (
                              <TabsTrigger
                                key={key}
                                value={key}
                                className="w-full justify-start rounded-lg px-3 py-2.5 text-left text-sm data-[state=active]:bg-primary/10 data-[state=active]:font-semibold data-[state=active]:text-primary data-[state=active]:shadow-none"
                              >
                                {key === "pfieLearning"
                                  ? "PFIE Operations & Learning"
                                  : key === "documents"
                                    ? "Internal documents"
                                    : key === "responsiblePlay"
                                      ? "Responsible Play"
                                      : key === "socialMedia"
                                        ? "Social Media"
                                        : t(`tabs.${key}`)}
                                {key === "puntAi" && <PuntAiMark className="ml-auto size-4" />}
                              </TabsTrigger>
                            ))}
                          </div>
                        </details>
                      ))}
                    </TabsList>
                  </aside>
                </div>

                <main className="min-w-0">
                  <div className="mb-4 flex items-center justify-between gap-3 border-b border-border pb-3">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                        Current section
                      </p>
                      <h2 className="mt-0.5 text-xl font-semibold tracking-tight">
                        {activeTab === "serviceStatus"
                          ? "Service Status"
                          : activeTab === "pfieLearning"
                            ? "PFIE Learning"
                            : activeTab === "puntAi"
                              ? "PUNT AI"
                              : activeTab === "documents"
                                ? "Internal documents"
                                : activeTab === "responsiblePlay"
                                  ? "Responsible Play"
                                  : activeTab === "socialMedia"
                                    ? "Social Media"
                                    : activeTab
                                      ? t(`tabs.${activeTab}`)
                                      : t("title")}
                      </h2>
                    </div>
                    <span className="hidden rounded-full border border-border bg-muted/40 px-3 py-1 text-[11px] font-medium text-muted-foreground sm:inline-flex">
                      Admin workspace
                    </span>
                  </div>

                  <TabsContent value="puntAi" className="mt-0">
                    <PuntAiAdmin />
                  </TabsContent>
                  <TabsContent value="serviceStatus" className="mt-0">
                    <ServiceStatusAdmin />
                  </TabsContent>
                  <TabsContent value="system" className="mt-0">
                    <SystemTab />
                  </TabsContent>
                  <TabsContent value="npi" className="mt-0">
                    <NpiAdminTab />
                  </TabsContent>
                  <TabsContent value="newsroom" className="mt-0">
                    <NewsroomTab />
                  </TabsContent>
                  <TabsContent value="socialMedia" className="mt-0">
                    <SocialMediaAdminTab />
                  </TabsContent>
                  <TabsContent value="notifications" className="mt-0">
                    <NotificationsHub />
                  </TabsContent>
                  <TabsContent value="emails" className="mt-0">
                    <EmailsAdmin />
                  </TabsContent>
                  <TabsContent value="analytics" className="mt-0">
                    <div className="space-y-5">
                      <AnalyticsTab />
                      <TeamFollowsPanel />
                    </div>
                  </TabsContent>
                  <TabsContent value="apiUsage" className="mt-0">
                    <ApiUsageTab />
                  </TabsContent>
                  <TabsContent value="documents" className="mt-0">
                    <AdminInternalDocumentsTab />
                  </TabsContent>
                  <TabsContent value="marketFeatures" className="mt-0">
                    <MarketFeaturesAdmin />
                  </TabsContent>
                  <TabsContent value="fantasyArena" className="mt-0">
                    <div className="space-y-5">
                      <FantasyArenaAccessAdmin />
                      <FantasyArenaControlAdmin />
                      <FantasyArenaManageAdmin />
                      <FantasyArenaCardsAdmin />
                      <FantasyArenaPilotAdmin />
                      <StoryStudioAdmin />
                      <PilotMoneyAdmin />
                      <FantasyArenaAdminTab />
                    </div>
                  </TabsContent>
                  <TabsContent value="responsiblePlay" className="mt-0">
                    <AdminResponsiblePlayTab />
                  </TabsContent>
                  <TabsContent value="platformUpdates" className="mt-0">
                    <PlatformUpdatesTab />
                  </TabsContent>
                  <TabsContent value="projectRules" className="mt-0">
                    <ProjectRulesTab />
                  </TabsContent>
                  <TabsContent value="synthetic" className="mt-0">
                    <SyntheticExperimentTab />
                  </TabsContent>
                  <TabsContent value="pfieLearning" className="mt-0">
                    <div className="space-y-5">
                      <PfieOperationsTab />
                      <PfieLearningTab />
                    </div>
                  </TabsContent>
                  <TabsContent value="log" className="mt-0">
                    <ActionLogTab />
                  </TabsContent>
                  <TabsContent value="fixtures" className="mt-0">
                    <FixturesTab />
                  </TabsContent>
                  <TabsContent value="settlement" className="mt-0">
                    <SettlementTab />
                  </TabsContent>
                  <TabsContent value="reports" className="mt-0">
                    <ReportsTab />
                  </TabsContent>
                  <TabsContent value="messages" className="mt-0">
                    <MessagesAdminTab />
                  </TabsContent>
                  <TabsContent value="feedback" className="mt-0">
                    <FeedbackOperationsTab />
                  </TabsContent>
                  <TabsContent value="users" className="mt-0">
                    <section className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/25 bg-primary/5 p-4">
                      <div>
                        <h3 className="font-semibold">Responsible Play reinstatement reviews</h3>
                        <p className="mt-1 text-sm text-muted-foreground">
                          Review member requests and manually approve or deny account reinstatement.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setTab("responsiblePlay")}
                        className="inline-flex h-10 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90"
                      >
                        Open review queue
                      </button>
                    </section>
                    <MembersTab />
                    <div className="mt-5">
                      <UsersTab />
                    </div>
                  </TabsContent>
                  <TabsContent value="identity" className="mt-0">
                    <IdentityTab />
                  </TabsContent>
                  <TabsContent value="rewards" className="mt-0">
                    <RewardsTab />
                  </TabsContent>
                  <TabsContent value="quests" className="mt-0">
                    <QuestsTab />
                  </TabsContent>
                  <TabsContent value="waitlist" className="mt-0">
                    <NpiWaitlistCard />
                    <WaitlistTab />
                  </TabsContent>
                  <TabsContent value="campaigns" className="mt-0">
                    <CampaignsTab />
                  </TabsContent>
                  <TabsContent value="marketing" className="mt-0">
                    <MarketingCommandCentreTab />
                  </TabsContent>
                  <TabsContent value="annualPass" className="mt-0">
                    <AnnualPassTab />
                  </TabsContent>
                  <TabsContent value="affiliates" className="mt-0">
                    <AffiliatesTab />
                  </TabsContent>
                  <TabsContent value="endorsements" className="mt-0">
                    <EndorsementsTab />
                  </TabsContent>
                  <TabsContent value="logos" className="mt-0">
                    <LogosTab />
                  </TabsContent>
                  <TabsContent value="translations" className="mt-0">
                    <TranslationsTab />
                  </TabsContent>
                  <TabsContent value="bookmakers" className="mt-0">
                    <BookmakerComplianceTab />
                  </TabsContent>
                  <TabsContent value="comparisons" className="mt-0">
                    <ComparisonsTab />
                  </TabsContent>
                  <TabsContent value="mobileApps" className="mt-0">
                    <MobileAppsTab />
                  </TabsContent>
                  <TabsContent value="growth" className="mt-0">
                    <GrowthTab />
                  </TabsContent>
                  <TabsContent value="popups" className="mt-0">
                    <PopupsTab />
                  </TabsContent>
                  <TabsContent value="release" className="mt-0">
                    <ReleaseControlTab onOpenTab={setTab} />
                  </TabsContent>
                  <TabsContent value="draw" className="mt-0">
                    <PracticeDrawTab />
                  </TabsContent>
                </main>
              </Tabs>
            </>
          )}
        </div>
      )}
    </RequireMember>
  );
}
