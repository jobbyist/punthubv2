import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAsync } from "@/hooks/use-async";
import {
  adminPlatformUpdatesOverview,
  adminSavePlatformTask,
  type PlatformTask,
} from "@/lib/platform-updates.functions";

const CATEGORY = "Fantasy Arena 3.0";
const panel = "card-surface p-5";

const PROGRAM = [
  {
    title: "00 — Fantasy Arena 3.0 | Product scope & Practice Mode audit",
    summary: "Establish the functional baseline and a migration map from the existing Practice Mode into Fantasy Arena 3.0 without losing working behaviour.",
    description: [
      "Audit the current /practice experience, simulator, seasons, fixtures, picks, crowd split, leaderboard, rewards, demo wallet, access rules and scheduled jobs.",
      "Inventory the eight existing fictional teams and their SVG crests; record source files, creation history and asset provenance.",
      "Decide which Practice Mode data and functionality are preserved, migrated, rewritten or retired. Keep the current experience available until the replacement passes acceptance.",
      "Define Arena competition rules, scoring, matchday lifecycle, ranking logic, user journeys and the MVP/non-MVP boundary.",
      "Keep Fantasy Arena's simulation and learning systems independent from the betting PFIE code paths and real-world betting datasets.",
      "Document product requirements, acceptance criteria, dependencies and release risks.",
    ].map((x) => "- " + x).join("\n"),
    dueDate: "2026-12-04",
    priority: "critical" as const,
  },
  {
    title: "01 — Fantasy Arena 3.0 | UX/UI system & Lovable prototype",
    summary: "Create the approved responsive experience and turn it into a runnable Lovable prototype for GitHub handoff.",
    description: [
      "Use the approved Arena dashboard reference as the mobile direction and build the desktop-first information architecture in parallel.",
      "Design responsive Home, Fixtures, My Squad, Duels, Rankings, match detail, profile and onboarding flows.",
      "Retain the Puntr brand system: Montserrat display, Inter body, ink/white/green palette, accessible contrast and existing spacing tokens.",
      "Produce reusable components, interaction states, loading/empty/error states and clear mobile navigation.",
      "Validate prototype flows with realistic fictional data before implementation handoff.",
      "Keep Fantasy Connect out of the MVP navigation and do not imply external integrations are available.",
    ].map((x) => "- " + x).join("\n"),
    dueDate: "2026-12-08",
    priority: "high" as const,
  },
  {
    title: "02 — Fantasy Arena 3.0 | IP ownership, brand clearance & legal review",
    summary: "Create a defensible IP register for Puntr's fictional clubs, crests, names, artwork, game systems and brand assets.",
    description: [
      "Create a dated asset register for Harbour City FC, Kloof Athletic, Highveld Rovers, Karoo United, Marula Stars, Baobab Wanderers, Protea Park and Savanna Town.",
      "Preserve source files, authorship records, design iterations, first-use evidence and assignment/contract documents.",
      "Run trademark clearance searches for club names, Arena branding and crests; obtain South African IP counsel's advice on trademark, copyright and any suitable design protection.",
      "Record ownership and assignment evidence for all commissioned work; do not assume an asset is protected merely because it is stored in the Puntr repository.",
      "Obtain South African gambling-law advice on competition mechanics, any PuntPoints staking, prizes, promotional mechanics and age/eligibility restrictions.",
      "Keep PuntPoints stakes, cash prizes and any cash-convertible mechanic disabled until written legal approval and product-policy sign-off are recorded.",
      "Review Terms, Privacy, Cookies, Responsible Play and related disclosures before release.",
    ].map((x) => "- " + x).join("\n"),
    dueDate: "2026-12-11",
    priority: "critical" as const,
  },
  {
    title: "03 — Fantasy Arena 3.0 | Subdomain, app shell & platform architecture",
    summary: "Establish fantasy.puntr.co.za as a dedicated product surface while reusing shared Puntr identity and approved infrastructure.",
    description: [
      "Plan and configure fantasy.puntr.co.za against the dedicated Fantasy Arena deployment only when the preview and release checks pass.",
      "Create an isolated Fantasy Arena application shell, navigation, route boundaries, SEO/noindex rules for private pages and responsive layouts.",
      "Reuse Puntr authentication and account identity safely; define server-side authorization and ownership boundaries for every Arena resource.",
      "Create a fantasy-owned data model and namespace for seasons, fictional teams, fixtures, events, picks, leagues, duels, standings and audit history.",
      "Keep Arena data and scoring isolated from real fixtures, betting predictions, real PuntPoints and the existing betting settlement ledger.",
      "Document environments, secrets, observability, rollback and deployment strategy. Do not create paid infrastructure without cost review.",
    ].map((x) => "- " + x).join("\n"),
    dueDate: "2026-12-15",
    priority: "high" as const,
  },
  {
    title: "04 — Fantasy Arena 3.0 | Core fantasy competition engine",
    summary: "Deliver the first-party engine for fictional clubs, scheduled matchdays, user entries, scoring and verified simulated results.",
    description: [
      "Migrate or deliberately reimplement the seeded fictional team model, team crests, season schedule, fixtures and deterministic simulator.",
      "Build season, round, fixture, team, user entry, result, points ledger and leaderboard models with explicit ownership and referential integrity.",
      "Preserve the current Practice Mode experience until the Arena replacement is functionally equivalent or better and migration is verified.",
      "Add transparent scoring rules, fixture lock times, result finalisation, correction/replay handling and idempotent settlement.",
      "Add audit trails for every score change and administrative override; prevent users from changing locked entries.",
      "Separate Arena Points from PuntPoints and make the non-cash competition model explicit in product copy and database rules.",
      "Test concurrency, retries, duplicate events, season rollover, missing results and recovery workflows.",
    ].map((x) => "- " + x).join("\n"),
    dueDate: "2027-01-02",
    priority: "critical" as const,
  },
  {
    title: "05 — Fantasy Arena 3.0 | Head-to-Head Duels & private leagues",
    summary: "Add social competition on top of the core Arena scoring service, with fair-play and abuse controls.",
    description: [
      "Build challenge creation, invitations, acceptance/decline, fixture selection, duel state, score comparison and final result recording.",
      "Support an MVP duel format and define cancellation, no-show, abandoned fixture and dispute handling.",
      "Add private league creation, invite codes, member roles, league tables and season-based competitions where time permits.",
      "Prevent self-matching, duplicate challenges, late entry changes, collusion patterns and unauthorised access to private leagues.",
      "Use Arena Points and leaderboard scoring only in the initial release; do not introduce PuntPoints stakes or cash-equivalent mechanics without written legal approval.",
      "Add user-facing rules, reporting, moderation and clear dispute pathways.",
    ].map((x) => "- " + x).join("\n"),
    dueDate: "2027-01-08",
    priority: "high" as const,
  },
  {
    title: "06 — PFIE 3.0 | Puntr Fantasy Intelligence Engine 3.0",
    summary: "Build a distinct intelligence and learning layer for fantasy competition, rather than coupling it to betting PFIE.",
    description: [
      "Define PFIE 3.0 as the Arena-specific intelligence engine: fantasy performance analytics, form signals, matchup context and explainable competition insights.",
      "Use Arena-generated events and verified fantasy outcomes as the primary learning and evaluation dataset.",
      "Keep synthetic experiments isolated as QA data; maintain provenance, versioning, reproducibility and auditable outcome labels.",
      "Use consent-aware, minimised and pseudonymous member activity; exclude personal identifiers from prompts, exports and general analytics.",
      "Measure calibration, coverage, drift, freshness, usefulness and model quality; label simulated or uncertain insights clearly.",
      "Keep the engine modular so models, scoring rules and insight providers can be swapped without rewriting the Arena competition core.",
      "Add spend controls, caching and admin visibility before enabling any paid external inference or data services.",
    ].map((x) => "- " + x).join("\n"),
    dueDate: "2027-01-14",
    priority: "high" as const,
  },
  {
    title: "07 — Fantasy Arena 3.0 | Admin operations, moderation & safety controls",
    summary: "Provide operational control over seasons, content, teams, fixtures, users, scoring, disputes and PFIE 3.0.",
    description: [
      "Create a dedicated Fantasy Arena Admin control room with separate access checks and auditable administrative actions.",
      "Manage seasons, matchdays, team metadata, fixture status, simulated results, scoring rules and leaderboard recalculation.",
      "Add duel and private-league moderation queues, user reports, suspension controls and dispute resolution.",
      "Expose PFIE 3.0 health, learning-data provenance, job runs, failed events, model versions and spend/usage visibility.",
      "Require a reason for score corrections and privileged actions; retain immutable audit records.",
      "Keep feature release gates closed by default and separate operational access from public member access.",
      "Preserve the 18+ gate and responsible-play messaging on every relevant Arena surface.",
    ].map((x) => "- " + x).join("\n"),
    dueDate: "2027-01-18",
    priority: "high" as const,
  },
  {
    title: "08 — Fantasy Arena 3.0 | QA, private beta, release & sports-category gate",
    summary: "Complete evidence-based launch verification and release Fantasy Arena before the next new sports category.",
    description: [
      "Run end-to-end tests across registration, sign-in, profile, fixtures, entries, scoring, duels, leagues, rankings and admin workflows.",
      "Test mobile, desktop, supported browsers, accessibility, performance, RLS, server authorization, privacy controls and abuse scenarios.",
      "Verify migration integrity, rollback, idempotent scoring, corrected results, scheduled jobs and recovery from partial failures.",
      "Run a controlled private beta, capture feedback and resolve launch-blocking defects before public access.",
      "Complete South African legal review and confirm the final competition rules, age gate, RG messaging, privacy notices and prohibited mechanics.",
      "Require exact-head Vercel Preview READY, successful lint/typecheck/build, production smoke tests and documented rollback before release.",
      "Release Fantasy Arena 3.0 on fantasy.puntr.co.za by the target window ending 26 January 2027.",
      "Treat Fantasy Arena 3.0 production readiness as a hard dependency before rolling out the next new sports category; reconcile the existing sports roadmap dates accordingly.",
    ].map((x) => "- " + x).join("\n"),
    dueDate: "2027-01-26",
    priority: "critical" as const,
  },
  {
    title: "FUTURE — Fantasy Connect | Yahoo Fantasy & local league partner research",
    summary: "Deferred separate expansion. Research third-party fantasy integrations and local league platform partnerships only after the Arena 3.0 core rollout is stable.",
    description: [
      "Keep Fantasy Connect outside the 6–8 week Fantasy Arena 3.0 critical path and ship it only as a separately approved expansion.",
      "Evaluate Yahoo Fantasy first, then ESPN, Sleeper and other viable providers; verify public API availability, OAuth flows, commercial terms, data licensing and provider restrictions.",
      "Map local South African fantasy leagues and smaller operators that could benefit from Puntr's platform, analytics, community features and competition infrastructure.",
      "Explore partnership models involving reciprocal community access, co-branded competitions, platform services or commercial revenue-sharing; quantify effort and expected distribution before committing.",
      "Do not assume the Flaim Fantasy ChatGPT connector is a public API, embeddable product or commercial integration right.",
      "Prepare a decision paper comparing technical workload, integration maintenance, addressable community, partner access, commercial upside, support burden and legal exposure.",
      "Build only after partner permission, provider terms, data access and a positive investment case are confirmed.",
    ].map((x) => "- " + x).join("\n"),
    dueDate: "",
    priority: "low" as const,
    future: true,
  },
] as const;

type Draft = { status: PlatformTask["status"]; progress: number };

function statusLabel(status: PlatformTask["status"]) {
  return {
    planned: "Planned",
    in_progress: "In progress",
    blocked: "Blocked",
    completed: "Completed",
    cancelled: "Cancelled",
  }[status];
}

function pct(value: number) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function FantasyArenaAdminTab() {
  const { t } = useTranslation("admin");
  const [tick, setTick] = useState(0);
  const [seeding, setSeeding] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const { data, loading, failed } = useAsync(() => adminPlatformUpdatesOverview(), [tick]);

  const tasks = useMemo(
    () => (data?.tasks ?? []).filter((task) => task.category === CATEGORY),
    [data?.tasks],
  );
  const phases = useMemo(
    () =>
      PROGRAM.map((phase, index) => ({
        ...phase,
        task: tasks.find((task) => task.title === phase.title),
        order: index,
      })),
    [tasks],
  );
  const deliveryPhases = phases.filter((phase) => !("future" in phase && phase.future));
  const futurePhase = phases.find((phase) => "future" in phase && phase.future);
  const progress = deliveryPhases.length
    ? pct(deliveryPhases.reduce((sum, phase) => sum + (phase.task?.progress ?? 0), 0) / deliveryPhases.length)
    : 0;
  const completed = deliveryPhases.filter((phase) => phase.task?.status === "completed").length;
  const blocked = deliveryPhases.filter((phase) => phase.task?.status === "blocked").length;
  const active = deliveryPhases.filter((phase) => phase.task?.status === "in_progress").length;
  const initialised = deliveryPhases.every((phase) => !!phase.task);

  async function initialiseProgramme() {
    setSeeding(true);
    try {
      const existing = new Set(tasks.map((task) => task.title));
      let created = 0;
      for (let index = 0; index < PROGRAM.length; index += 1) {
        const phase = PROGRAM[index]!;
        if (existing.has(phase.title)) continue;
        const result = await adminSavePlatformTask({
          data: {
            title: phase.title,
            description: phase.description,
            category: CATEGORY,
            status: "planned",
            priority: phase.priority,
            progress: 0,
            dueDate: phase.dueDate,
            sortOrder: 3200 + index,
          },
        });
        if (!result.ok) throw new Error(result.message);
        created += 1;
      }
      toast.success(created ? t("fantasyArena.seeded", { count: created }) : t("fantasyArena.alreadySeeded"));
      setTick((value) => value + 1);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("fantasyArena.seedFailed"));
    } finally {
      setSeeding(false);
    }
  }

  async function savePhase(task: PlatformTask) {
    const draft = drafts[task.id] ?? { status: task.status, progress: task.progress };
    setSavingId(task.id);
    try {
      const result = await adminSavePlatformTask({
        data: {
          id: task.id,
          title: task.title,
          description: task.description,
          category: task.category,
          status: draft.status,
          priority: task.priority,
          progress: draft.status === "completed" ? 100 : pct(draft.progress),
          dueDate: task.dueDate ?? "",
          sortOrder: task.sortOrder,
        },
      });
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      toast.success(t("fantasyArena.saved"));
      setDrafts((current) => {
        const next = { ...current };
        delete next[task.id];
        return next;
      });
      setTick((value) => value + 1);
    } catch {
      toast.error(t("fantasyArena.saveFailed"));
    } finally {
      setSavingId(null);
    }
  }

  const gates = [
    {
      title: t("fantasyArena.gates.arena"),
      description: t("fantasyArena.gates.arenaDescription"),
      ready: deliveryPhases.slice(0, 5).every((phase) => phase.task?.status === "completed"),
    },
    {
      title: t("fantasyArena.gates.duels"),
      description: t("fantasyArena.gates.duelsDescription"),
      ready: deliveryPhases[5]?.task?.status === "completed",
    },
    {
      title: t("fantasyArena.gates.pfie"),
      description: t("fantasyArena.gates.pfieDescription"),
      ready: deliveryPhases[6]?.task?.status === "completed",
    },
    {
      title: t("fantasyArena.gates.admin"),
      description: t("fantasyArena.gates.adminDescription"),
      ready: deliveryPhases[7]?.task?.status === "completed",
    },
    {
      title: t("fantasyArena.gates.release"),
      description: t("fantasyArena.gates.releaseDescription"),
      ready: deliveryPhases.every((phase) => phase.task?.status === "completed"),
    },
  ];

  return (
    <div className="space-y-5">
      <section className={panel}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
              {t("fantasyArena.eyebrow")}
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold">{t("fantasyArena.title")}</h2>
            <p className="mt-1 max-w-3xl text-sm text-muted-foreground">{t("fantasyArena.intro")}</p>
            <div className="mt-3 flex flex-wrap gap-2 text-xs">
              <span className="border border-border px-2 py-1 font-semibold">fantasy.puntr.co.za</span>
              <span className="border border-border px-2 py-1 text-muted-foreground">PFIE 3.0 · Puntr Fantasy Intelligence Engine 3.0</span>
              <span className="border border-amber-500/40 bg-amber-500/5 px-2 py-1 font-semibold text-amber-700 dark:text-amber-300">Target · 26 Jan 2027</span>
            </div>
          </div>
          <Button size="sm" variant="outline" onClick={() => setTick((value) => value + 1)}>
            {t("fantasyArena.refresh")}
          </Button>
        </div>
        {failed && (
          <p role="alert" className="mt-4 text-sm text-destructive">{t("fantasyArena.loadFailed")}</p>
        )}
        {loading && !data && (
          <p className="mt-4 text-sm text-muted-foreground">{t("fantasyArena.loading")}</p>
        )}
        {data && (
          <>
            <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="rounded-lg border border-border p-3">
                <p className="text-xs text-muted-foreground">{t("fantasyArena.metrics.progress")}</p>
                <p className="mt-1 text-2xl font-bold tnum">{progress}%</p>
              </div>
              <div className="rounded-lg border border-border p-3">
                <p className="text-xs text-muted-foreground">{t("fantasyArena.metrics.completed")}</p>
                <p className="mt-1 text-2xl font-bold tnum">{completed}/{deliveryPhases.length}</p>
              </div>
              <div className="rounded-lg border border-border p-3">
                <p className="text-xs text-muted-foreground">{t("fantasyArena.metrics.active")}</p>
                <p className="mt-1 text-2xl font-bold tnum">{active}</p>
              </div>
              <div className="rounded-lg border border-border p-3">
                <p className="text-xs text-muted-foreground">{t("fantasyArena.metrics.blocked")}</p>
                <p className="mt-1 text-2xl font-bold tnum">{blocked}</p>
              </div>
            </div>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-primary transition-all" style={{ width: progress + "%" }} />
            </div>
            {!initialised && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border border-primary/25 bg-primary/5 p-4">
                <div>
                  <p className="text-sm font-semibold">{t("fantasyArena.initialiseTitle")}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{t("fantasyArena.initialiseBody")}</p>
                </div>
                <Button size="sm" onClick={() => void initialiseProgramme()} disabled={seeding}>
                  {seeding ? t("fantasyArena.seeding") : t("fantasyArena.initialise")}
                </Button>
              </div>
            )}
          </>
        )}
      </section>

      <section className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-lg font-bold">{t("fantasyArena.releaseGates")}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{t("fantasyArena.releaseGatesBody")}</p>
          </div>
          <span className="border border-amber-500/40 bg-amber-500/5 px-3 py-1 text-xs font-bold uppercase tracking-wide text-amber-700 dark:text-amber-300">
            {t("fantasyArena.releaseLocked")}
          </span>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {gates.map((gate) => (
            <article key={gate.title} className="rounded-lg border border-border p-4">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-semibold">{gate.title}</h4>
                <span className={gate.ready ? "text-xs font-semibold text-primary" : "text-xs font-semibold text-muted-foreground"}>
                  {gate.ready ? t("fantasyArena.ready") : t("fantasyArena.notReady")}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{gate.description}</p>
            </article>
          ))}
        </div>
        <div className="mt-4 border border-amber-500/40 bg-amber-500/5 p-4">
          <p className="text-sm font-semibold">{t("fantasyArena.pointsGateTitle")}</p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{t("fantasyArena.pointsGateBody")}</p>
        </div>
      </section>

      <section className={panel}>
        <div>
          <h3 className="font-display text-lg font-bold">{t("fantasyArena.workstreams")}</h3>
          <p className="mt-1 text-sm text-muted-foreground">{t("fantasyArena.workstreamsBody")}</p>
        </div>
        <div className="mt-4 space-y-3">
          {deliveryPhases.map((phase, index) => {
            const task = phase.task;
            const draft = task ? drafts[task.id] ?? { status: task.status, progress: task.progress } : null;
            return (
              <article key={phase.title} className="rounded-lg border border-border p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                      {t("fantasyArena.phase", { number: String(index + 1).padStart(2, "0") })} · {phase.dueDate}
                    </p>
                    <h4 className="mt-1 text-sm font-semibold">{phase.title.replace(/^\d\d — /, "")}</h4>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{phase.summary}</p>
                  </div>
                  <span className="border border-border px-2 py-1 text-[11px] font-semibold">
                    {task ? statusLabel(task.status) : t("fantasyArena.notInitialised")}
                  </span>
                </div>
                {task && draft ? (
                  <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_8rem_auto] sm:items-end">
                    <label className="text-xs font-medium text-muted-foreground">
                      {t("fantasyArena.status")}
                      <select
                        className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
                        value={draft.status}
                        onChange={(event) => setDrafts((current) => ({ ...current, [task.id]: { ...draft, status: event.target.value as PlatformTask["status"] } }))}
                      >
                        {(["planned", "in_progress", "blocked", "completed", "cancelled"] as const).map((status) => (
                          <option key={status} value={status}>{statusLabel(status)}</option>
                        ))}
                      </select>
                    </label>
                    <label className="text-xs font-medium text-muted-foreground">
                      {t("fantasyArena.progress")}
                      <Input
                        className="mt-1"
                        type="number"
                        min={0}
                        max={100}
                        value={draft.progress}
                        disabled={draft.status === "completed"}
                        onChange={(event) => setDrafts((current) => ({ ...current, [task.id]: { ...draft, progress: Number(event.target.value) } }))}
                      />
                    </label>
                    <Button size="sm" variant="outline" onClick={() => void savePhase(task)} disabled={savingId === task.id}>
                      {savingId === task.id ? t("fantasyArena.saving") : t("fantasyArena.save")}
                    </Button>
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-muted-foreground">{t("fantasyArena.createPlanFirst")}</p>
                )}
              </article>
            );
          })}
        </div>
      </section>

      <section className={panel}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-lg font-bold">{t("fantasyArena.ipRegister")}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{t("fantasyArena.ipRegisterBody")}</p>
          </div>
          <span className="border border-amber-500/40 bg-amber-500/5 px-2 py-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
            {t("fantasyArena.protectionPending")}
          </span>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            ["Harbour City FC", "harbour-city-fc.svg"],
            ["Kloof Athletic", "kloof-athletic.svg"],
            ["Highveld Rovers", "highveld-rovers.svg"],
            ["Karoo United", "karoo-united.svg"],
            ["Marula Stars", "marula-stars.svg"],
            ["Baobab Wanderers", "baobab-wanderers.svg"],
            ["Protea Park", "protea-park.svg"],
            ["Savanna Town", "savanna-town.svg"],
          ].map(([name, logo]) => (
            <div key={name} className="flex items-center gap-2 border border-border p-2">
              <img src={"/teams/practice/" + logo} alt="" className="size-8 object-contain" />
              <span className="text-xs font-semibold">{name}</span>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{t("fantasyArena.ipDisclaimer")}</p>
      </section>

      <section className="border border-dashed border-border p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">{t("fantasyArena.futureLabel")}</p>
            <h3 className="mt-1 font-display text-lg font-bold">{futurePhase?.title.replace(/^FUTURE — /, "")}</h3>
            <p className="mt-1 max-w-3xl text-sm text-muted-foreground">{futurePhase?.summary}</p>
            <p className="mt-2 text-xs text-muted-foreground">{t("fantasyArena.futureBody")}</p>
          </div>
          <span className="border border-border px-2 py-1 text-xs font-semibold text-muted-foreground">
            {futurePhase?.task ? statusLabel(futurePhase.task.status) : t("fantasyArena.notInitialised")}
          </span>
        </div>
        {futurePhase?.task && (
          <details className="mt-3">
            <summary className="cursor-pointer text-xs font-semibold text-primary">{t("fantasyArena.viewDeferredCriteria")}</summary>
            <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-muted-foreground">{futurePhase.task.description}</p>
          </details>
        )}
      </section>
    </div>
  );
}
