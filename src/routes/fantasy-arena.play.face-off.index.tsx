import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import {
  ArenaFailed,
  ArenaLoading,
  panel,
  quietButton,
} from "@/components/fantasy-arena/arena-parts";
import { ChallengeSheet, useRivalryLine } from "@/components/fantasy-arena/faceoff-parts";
import { Backdrop, storyTitle } from "@/components/fantasy-arena/story/story-parts";
import { UserAvatar } from "@/components/user-avatar";
import { arenaRpc } from "@/lib/fantasy-access";
import { arenaErrorKey, useArena } from "@/lib/fantasy-arena";
import { byTurn, turnOf, type FaceoffHome, type FaceoffMatch } from "@/lib/faceoff";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/fantasy-arena/play/face-off/")({ component: FaceoffPage });

const h2 = "font-display text-[19px] font-extrabold tracking-tight";

function FaceoffPage() {
  const { t } = useTranslation("fantasy-arena");
  const navigate = useNavigate();
  const rivalry = useRivalryLine();
  const [to, setTo] = useState<string | null | undefined>(undefined);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const { data, failed, reload } = useArena(
    () => arenaRpc<FaceoffHome>("fantasy_faceoff_home"),
    "faceoff",
    () => 30_000,
  );
  if (failed) return <ArenaFailed onRetry={reload} />;
  if (!data) return <ArenaLoading />;
  const open = (id: string) =>
    void navigate({ to: "/fantasy-arena/play/face-off/$id", params: { id } });

  async function act(run: () => Promise<unknown>) {
    setBusy(true);
    try {
      await run();
    } catch (e) {
      toast.error(t(arenaErrorKey(e)));
    } finally {
      setBusy(false);
    }
  }
  const matches = [...data.matches].sort(byTurn);
  const busyWith = new Set(
    data.matches.filter((m) => turnOf(m) !== "over").map((m) => m.them?.username),
  );

  return (
    <div className="mx-auto max-w-[520px] space-y-4 lg:max-w-none">
      <header className="relative h-[220px] overflow-hidden rounded-[28px] bg-[#0A100C]">
        <Backdrop set="tunnel" />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#0A100C] to-transparent"
        />
        <h1 className={cn(storyTitle, "absolute bottom-3.5 left-[18px] text-[44px]")}>
          {t("faceoff.title")}
        </h1>
      </header>
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <div className="space-y-4">
          <p className="leading-relaxed text-[#D5DDD7]">{t("faceoff.lead1")}</p>
          <p className="flex items-center justify-between gap-3 rounded-[18px] bg-[var(--arena-gold)] px-4 py-3.5 text-[15px] font-bold text-[#2B1F00]">
            {data.free_left > 0 ? (
              <>
                <span>{t("faceoff.firstFree")}</span>
                <span className="whitespace-nowrap">
                  {t("faceoff.left", { count: data.free_left })}
                </span>
              </>
            ) : (
              <>
                <span>{t("faceoff.entryIs", { count: data.price ?? 1 })}</span>
                <span className="whitespace-nowrap">
                  {t("credits", { count: data.pro_left + data.credits })}
                </span>
              </>
            )}
          </p>
          {matches.length > 0 && (
            <section className={cn(panel, "pb-2")} aria-labelledby="faceoff-open">
              <h2 id="faceoff-open" className={cn(h2, "pb-2")}>
                {t("faceoff.yours")}
              </h2>
              <ul className="divide-y divide-border">
                {matches.map((m) => {
                  const turn = turnOf(m);
                  const mine = turn === "answer" || turn === "call";
                  return (
                    <li key={m.id}>
                      <Link
                        to="/fantasy-arena/play/face-off/$id"
                        params={{ id: m.id }}
                        className="flex min-h-16 items-center gap-3 py-2.5"
                      >
                        <UserAvatar
                          username={m.them?.username ?? "?"}
                          url={m.them?.avatar_url}
                          alt=""
                          className="size-12"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-bold">
                            {m.them ? `@${m.them.username}` : t("faceoff.byLink")}
                          </span>
                          <span
                            className={cn(
                              "block text-sm",
                              mine ? "font-semibold text-primary" : "text-muted-foreground",
                            )}
                          >
                            {turn === "over"
                              ? t(`faceoff.over.${m.result ?? m.status}`)
                              : t(`faceoff.turn.${turn}`)}
                          </span>
                        </span>
                        {(m.status === "active" || m.status === "finished") && (
                          <span className="font-display text-xl font-black tnum">
                            {m.my_goals} – {m.their_goals}
                          </span>
                        )}
                        <ChevronRight className="size-5 shrink-0" aria-hidden />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </div>
        <div className="space-y-4">
          <section className={cn(panel, "pb-2")} aria-labelledby="faceoff-mates">
            <h2 id="faceoff-mates" className={cn(h2, "pb-2")}>
              {t("faceoff.mates")}
            </h2>
            {data.mates.length === 0 ? (
              <p className="pb-4 text-[15px] leading-relaxed text-muted-foreground">
                {t("faceoff.noMates")}
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {data.mates.map((m) => (
                  <li key={m.username} className="flex items-center gap-3 py-2.5">
                    <UserAvatar
                      username={m.username}
                      url={m.avatar_url}
                      alt=""
                      className="size-12"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold">@{m.username}</span>
                      <span className="block text-sm text-muted-foreground">
                        {rivalry(m.rivalry)}
                      </span>
                    </span>
                    {!busyWith.has(m.username) && (
                      <button
                        type="button"
                        className={quietButton}
                        onClick={() => setTo(m.username)}
                        aria-label={t("faceoff.challengeName", { name: m.username })}
                      >
                        {t("faceoff.challenge")}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <form
              className="flex gap-2 border-t border-border py-3"
              onSubmit={(e) => {
                e.preventDefault();
                const clean = name.trim().replace(/^@/, "");
                if (clean) setTo(clean);
              }}
            >
              <label className="min-w-0 flex-1">
                <span className="sr-only">{t("faceoff.username")}</span>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t("faceoff.username")}
                  autoCapitalize="none"
                  autoCorrect="off"
                  maxLength={21}
                  className="h-11 w-full rounded-2xl border border-input bg-muted px-4 text-base placeholder:text-muted-foreground"
                />
              </label>
              <button type="submit" disabled={!name.trim()} className={quietButton}>
                {t("faceoff.challenge")}
              </button>
            </form>
          </section>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              className={cn(quietButton, "min-h-[50px] text-base")}
              onClick={() => setTo(null)}
            >
              {t("faceoff.byLinkButton")}
            </button>
            <button
              type="button"
              disabled={busy}
              className={cn(quietButton, "min-h-[50px] text-base")}
              onClick={() =>
                void act(async () => {
                  const m = await arenaRpc<FaceoffMatch>("fantasy_faceoff_create", {
                    p_practice: true,
                  });
                  open(m.id);
                })
              }
            >
              {t("faceoff.practise")}
            </button>
          </div>
          <div className="flex items-center justify-between gap-3 rounded-[20px] bg-card p-4">
            <p className="text-[15px]">
              {t(data.challenges_off ? "faceoff.challengesOff" : "faceoff.challengesOn")}
            </p>
            <button
              type="button"
              disabled={busy}
              className={quietButton}
              onClick={() =>
                void act(async () => {
                  await arenaRpc("fantasy_faceoff_set_challenges", { p_off: !data.challenges_off });
                  reload();
                })
              }
            >
              {t(data.challenges_off ? "faceoff.allow" : "faceoff.stop")}
            </button>
          </div>
        </div>
      </div>
      <p className="text-center text-sm leading-relaxed text-muted-foreground">
        {t("faceoff.nothingToWin")}
      </p>
      <ChallengeSheet
        to={to}
        entry={data}
        onClose={() => setTo(undefined)}
        onSent={(m) => open(m.id)}
      />
    </div>
  );
}
