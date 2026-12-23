import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowDown, ArrowLeft, ArrowUp, Clock3, ShieldCheck, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { EmptyState } from "@/components/empty-state";
import { AppShell } from "@/components/layout/app-shell";
import { RequireMember } from "@/components/account-gate";
import { RgNotice } from "@/components/rg-notice";
import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import { fetchLeague } from "@/lib/leagues-data";
import {
  fetchFantasyDraftRoom,
  saveFantasyDraftSetup,
  setFantasyDraftPreferences,
  type FantasyDraftFormat,
  type FantasyDraftMember,
  type FantasyDraftRoom,
  type FantasySport,
} from "@/lib/fantasy-drafts";
import { headT } from "@/lib/i18n/head";
import { FantasyRulesPanel } from "@/components/fantasy-arena/fantasy-rules-panel";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function localDateTime(date: Date) {
  const adjusted = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return adjusted.toISOString().slice(0, 16);
}

export const Route = createFileRoute("/fantasy-arena/draft/$leagueId")({
  head: ({ match }) => {
    const t = headT(match.context.locale, "fantasy-arena");
    return {
      meta: [{ title: t("draft.metaTitle") }, { name: "robots", content: "noindex, nofollow" }],
    };
  },
  component: DraftRoute,
});

function DraftRoute() {
  return <RequireMember>{() => <DraftPage />}</RequireMember>;
}

function DraftPage() {
  const { t } = useTranslation("fantasy-arena");
  const { leagueId } = Route.useParams();
  const { user, loading } = useSession();
  const [league, setLeague] = useState<Awaited<ReturnType<typeof fetchLeague>> | null | undefined>(
    undefined,
  );
  const [room, setRoom] = useState<FantasyDraftRoom | null>(null);
  const [members, setMembers] = useState<FantasyDraftMember[]>([]);
  const [sport, setSport] = useState<FantasySport>("soccer");
  const [format, setFormat] = useState<FantasyDraftFormat>("snake");
  const [pickSeconds, setPickSeconds] = useState(90);
  const [scheduledAt, setScheduledAt] = useState(() =>
    localDateTime(new Date(Date.now() + 24 * 60 * 60_000)),
  );
  const [saving, setSaving] = useState(false);
  const [preferenceSaving, setPreferenceSaving] = useState(false);

  useEffect(() => {
    if (!user || !UUID.test(leagueId)) {
      if (!loading) setLeague(null);
      return;
    }
    let live = true;
    Promise.all([fetchLeague(leagueId), fetchFantasyDraftRoom(leagueId)])
      .then(([nextLeague, nextRoom]) => {
        if (!live) return;
        setLeague(nextLeague);
        setRoom(nextRoom);
        setMembers(nextRoom.members);
        if (nextRoom.draft) {
          setSport(nextRoom.draft.sport);
          setFormat(nextRoom.draft.format);
          setPickSeconds(nextRoom.draft.pick_seconds);
          if (nextRoom.draft.scheduled_at)
            setScheduledAt(localDateTime(new Date(nextRoom.draft.scheduled_at)));
        }
      })
      .catch(() => {
        if (live) setLeague(null);
      });
    return () => {
      live = false;
    };
  }, [leagueId, user, loading]);

  const isCaptain = Boolean(league && user && league.owner_id === user.id);
  const currentMember = members.find((member) => member.user_id === user?.id);
  const draft = room?.draft ?? null;

  function moveMember(index: number, direction: -1 | 1) {
    setMembers((current) => {
      const next = [...current];
      const target = index + direction;
      if (target < 0 || target >= next.length) return current;
      [next[index], next[target]] = [next[target], next[index]];
      return next.map((member, i) => ({ ...member, draft_position: i + 1 }));
    });
  }

  async function saveSetup() {
    if (!league || !isCaptain || !room?.schemaReady) return;
    if (members.length < 4 || members.length > 20) {
      toast.error(t("draft.setup.memberCountError"));
      return;
    }
    setSaving(true);
    try {
      await saveFantasyDraftSetup({
        leagueId: league.id,
        sport,
        format,
        pickSeconds,
        scheduledAt: format === "snake" ? new Date(scheduledAt).toISOString() : null,
        order: members.map((member) => member.user_id),
      });
      const next = await fetchFantasyDraftRoom(league.id);
      setRoom(next);
      setMembers(next.members);
      toast.success(t("draft.setup.saved"));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("draft.errors.save"));
    } finally {
      setSaving(false);
    }
  }

  async function toggleAutopick(enabled: boolean) {
    if (!draft || !currentMember) return;
    setPreferenceSaving(true);
    try {
      await setFantasyDraftPreferences({
        draftId: draft.id,
        autopickEnabled: enabled,
        pickQueue: currentMember.pick_queue,
      });
      const next = await fetchFantasyDraftRoom(leagueId);
      setRoom(next);
      setMembers(next.members);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("draft.errors.preferences"));
    } finally {
      setPreferenceSaving(false);
    }
  }

  if (league === undefined) {
    return (
      <AppShell>
        <div className="mx-auto h-40 max-w-4xl animate-pulse rounded-2xl bg-muted" />
      </AppShell>
    );
  }

  if (!league || !room) {
    return (
      <AppShell>
        <EmptyState
          art="podium"
          title={t("draft.missing.title")}
          body={t("draft.missing.body")}
          action={
            <Button asChild>
              <Link to="/fantasy-arena">{t("draft.back")}</Link>
            </Button>
          }
        />
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl space-y-6">
        <Link
          to="/fantasy-arena"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden /> {t("draft.back")}
        </Link>

        <header>
          <p className="text-xs font-extrabold text-primary">{t("draft.eyebrow")}</p>
          <h1 className="mt-2 text-3xl font-black tracking-tight">{league.name}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{t("draft.lead")}</p>
        </header>

        <section className="card-surface p-5 sm:p-7" aria-labelledby="draft-setup-title">
          <div className="flex items-center gap-2 text-primary">
            <Users className="size-4" aria-hidden />
            <h2 id="draft-setup-title" className="text-lg font-extrabold">
              {t("draft.setup.title")}
            </h2>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">{t("draft.setup.body")}</p>
          {!room.schemaReady && (
            <p className="mt-3 rounded-xl border border-primary/25 bg-primary/5 p-3 text-xs text-muted-foreground">
              {t("draft.setup.migrationPending")}
            </p>
          )}

          <fieldset className="mt-5">
            <legend className="text-sm font-semibold">{t("draft.setup.sport")}</legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              {(["soccer", "rugby", "basketball"] as const).map((value) => (
                <label
                  key={value}
                  className={`flex cursor-pointer items-center gap-2 rounded-xl border p-3 text-sm ${sport === value ? "border-primary bg-primary/10" : "border-border"}`}
                >
                  <input
                    type="radio"
                    name="fantasy-sport"
                    value={value}
                    checked={sport === value}
                    disabled={!isCaptain}
                    onChange={() => setSport(value)}
                  />
                  <span className="font-semibold">{t(`draft.sports.${value}`)}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="mt-5">
            <legend className="text-sm font-semibold">{t("draft.setup.format")}</legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {(["snake", "salary_cap"] as const).map((value) => (
                <label
                  key={value}
                  className={`rounded-xl border p-3 text-sm ${format === value ? "border-primary bg-primary/10" : "border-border"} ${isCaptain ? "cursor-pointer" : ""}`}
                >
                  <span className="flex items-center gap-2 font-semibold">
                    <input
                      type="radio"
                      name="draft-format"
                      value={value}
                      checked={format === value}
                      disabled={!isCaptain}
                      onChange={() => setFormat(value)}
                    />
                    {t(`draft.formats.${value}.title`)}
                  </span>
                  <span className="mt-1 block pl-6 text-xs leading-5 text-muted-foreground">
                    {t(`draft.formats.${value}.body`)}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          {format === "snake" && (
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-semibold">
                <span className="flex items-center gap-2">
                  <Clock3 className="size-4 text-primary" aria-hidden /> {t("draft.setup.pickTime")}
                </span>
                <select
                  value={pickSeconds}
                  disabled={!isCaptain}
                  onChange={(event) => setPickSeconds(Number(event.target.value))}
                  className="mt-2 h-11 w-full rounded-xl border border-input bg-background px-3 text-sm"
                >
                  {[30, 60, 90, 120, 180].map((seconds) => (
                    <option key={seconds} value={seconds}>
                      {t("draft.setup.seconds", { count: seconds })}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-semibold">
                {t("draft.setup.scheduledAt")}
                <input
                  type="datetime-local"
                  value={scheduledAt}
                  disabled={!isCaptain}
                  onChange={(event) => setScheduledAt(event.target.value)}
                  className="mt-2 h-11 w-full rounded-xl border border-input bg-background px-3 text-sm"
                />
                <span className="mt-1 block text-xs font-normal text-muted-foreground">
                  {t("draft.setup.timezone")}
                </span>
              </label>
            </div>
          )}

          <div className="mt-6">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold">{t("draft.setup.order")}</h3>
              <span className="text-xs text-muted-foreground tnum">
                {t("draft.setup.memberCount", { count: members.length })}
              </span>
            </div>
            <ol className="mt-3 space-y-2">
              {members.map((member, index) => (
                <li
                  key={member.user_id}
                  className="flex items-center gap-3 rounded-xl border border-border p-3"
                >
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-bold text-primary tnum">
                    {index + 1}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                    {member.display_name || `@${member.username}`}
                  </span>
                  {isCaptain && format === "snake" && (
                    <span className="flex gap-1">
                      <Button
                        size="icon"
                        variant="outline"
                        disabled={index === 0}
                        onClick={() => moveMember(index, -1)}
                        aria-label={t("draft.setup.moveUp")}
                      >
                        <ArrowUp />
                      </Button>
                      <Button
                        size="icon"
                        variant="outline"
                        disabled={index === members.length - 1}
                        onClick={() => moveMember(index, 1)}
                        aria-label={t("draft.setup.moveDown")}
                      >
                        <ArrowDown />
                      </Button>
                    </span>
                  )}
                </li>
              ))}
            </ol>
            {members.length < 4 && (
              <p className="mt-2 text-xs text-destructive">{t("draft.setup.memberCountError")}</p>
            )}
          </div>

          {isCaptain ? (
            <Button
              className="mt-6 w-full sm:w-auto"
              onClick={() => void saveSetup()}
              disabled={
                saving ||
                !room.schemaReady ||
                members.length < 4 ||
                members.length > 20 ||
                (format === "snake" && !scheduledAt)
              }
            >
              {saving
                ? t("draft.setup.saving")
                : room.schemaReady
                  ? t("draft.setup.save")
                  : t("draft.setup.migrationPendingButton")}
            </Button>
          ) : (
            <p className="mt-5 text-xs text-muted-foreground">{t("draft.setup.captainOnly")}</p>
          )}
        </section>

        {draft && (
          <FantasyRulesPanel leagueId={league.id} sport={draft.sport} isCaptain={isCaptain} />
        )}

        {draft && (
          <section className="card-surface p-5 sm:p-7" aria-labelledby="draft-room-title">
            <div className="flex items-center gap-2 text-primary">
              <ShieldCheck className="size-4" aria-hidden />
              <h2 id="draft-room-title" className="text-lg font-extrabold">
                {t("draft.room.title")}
              </h2>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl bg-muted/50 p-3">
                <p className="text-xs text-muted-foreground">{t("draft.room.sport")}</p>
                <p className="mt-1 font-semibold">{t(`draft.sports.${draft.sport}`)}</p>
              </div>
              <div className="rounded-xl bg-muted/50 p-3">
                <p className="text-xs text-muted-foreground">{t("draft.room.format")}</p>
                <p className="mt-1 font-semibold">{t(`draft.formats.${draft.format}.title`)}</p>
              </div>
              <div className="rounded-xl bg-muted/50 p-3">
                <p className="text-xs text-muted-foreground">{t("draft.room.status")}</p>
                <p className="mt-1 font-semibold">{t(`draft.status.${draft.status}`)}</p>
              </div>
            </div>
            {currentMember && (
              <div className="mt-5 rounded-xl border border-border p-4">
                <label className="flex items-center justify-between gap-4 text-sm font-semibold">
                  <span>{t("draft.room.autopick")}</span>
                  <input
                    type="checkbox"
                    checked={currentMember.autopick_enabled}
                    disabled={preferenceSaving || !room.schemaReady || draft.status !== "setup"}
                    onChange={(event) => void toggleAutopick(event.target.checked)}
                    className="size-5 accent-primary"
                  />
                </label>
                <p className="mt-2 text-xs text-muted-foreground">{t("draft.room.autopickHint")}</p>
                <div className="mt-3 border-t border-border pt-3">
                  <p className="text-sm font-semibold">
                    {t("draft.room.queue", { count: currentMember.queue_count })}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t("draft.room.queueLocked")}
                  </p>
                </div>
              </div>
            )}
            <div className="mt-5 rounded-xl border border-primary/25 bg-primary/5 p-4">
              <p className="text-sm font-semibold">{t("draft.room.notLiveTitle")}</p>
              <p className="mt-1 text-sm text-muted-foreground">{t("draft.room.notLiveBody")}</p>
            </div>
          </section>
        )}

        <RgNotice variant="compact" />
      </div>
    </AppShell>
  );
}
