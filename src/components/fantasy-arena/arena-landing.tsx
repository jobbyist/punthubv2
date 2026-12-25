import { Link } from "@tanstack/react-router";
import { ArrowRight, Trophy } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import "./arena.css";
import { FeatureLogo } from "@/components/feature/feature-logo";
import { NotifyMeButton } from "@/components/notify-me-button";
import { RgNotice } from "@/components/rg-notice";
import { Button } from "@/components/ui/button";
import { ArenaExtras, ExtraLinks } from "@/components/fantasy-arena/arena-extras";
import {
  ARENA_HERO,
  ARENA_SHOWCASE,
  beforeOpening,
  extraStages,
  type ArenaExtra,
  type ExtraStage,
} from "@/lib/arena-showcase";
import { openArenaExtras, openArenaSports, useArenaStatus } from "@/lib/fantasy-access";
import { ARENA_SPORTS, type ArenaSport } from "@/lib/fantasy-rules";
import { cn } from "@/lib/utils";

const STEPS = ["build", "captain", "watch"] as const;
const CONTESTS = [
  ["cup", "cup-kasi-knockout", "Kasi Knockout Cup", 460, 380],
  ["sprints", "contest-arena-sprints", "The Arena Sprints", 485, 365],
] as const;

const h2 =
  "font-display text-[32px] font-black leading-none tracking-[-0.04em] text-balance lg:text-[46px]";
const shot = "h-auto w-full rounded-[20px] object-cover";

const ctaClass =
  "h-[58px] w-full rounded-2xl px-7 text-base font-bold disabled:opacity-80 sm:w-auto";

type Entry = "play" | "join" | "refused" | "wait";

/** The way in, a free account once the Arena is open to everyone, or "tell me when it opens". */
function Cta({ entry }: { entry: Entry }) {
  const { t } = useTranslation("fantasy-arena");
  if (entry === "refused")
    return (
      <Button asChild size="lg" variant="outline" className={ctaClass}>
        <Link to="/feedback" search={{ page: "Fantasy Arena" }}>
          {t("landing.ask")}
        </Link>
      </Button>
    );
  if (entry === "join")
    return (
      <Button asChild size="lg" className={ctaClass}>
        <Link to="/join" search={{ next: "/fantasy-arena/play" }}>
          {t("landing.join")} <ArrowRight className="ml-2 size-4" aria-hidden />
        </Link>
      </Button>
    );
  if (entry === "play")
    return (
      <Button asChild size="lg" className={ctaClass}>
        <Link to="/fantasy-arena/play">
          {t("enter")} <ArrowRight className="ml-2 size-4" aria-hidden />
        </Link>
      </Button>
    );
  return (
    <NotifyMeButton
      feature="fantasy_arena"
      ctaLabel={t("landing.notify")}
      doneLabel={t("landing.notified")}
      className={ctaClass}
    />
  );
}

const NOTE: Record<Entry, string> = {
  play: "enterNote",
  join: "landing.joinNote",
  refused: "landing.refused",
  wait: "landing.free",
};

/** Rugby and basketball word a step their own way where the sport is different. */
const OWN_STEP: Partial<Record<ArenaSport, readonly (typeof STEPS)[number][]>> = {
  rugby: ["build"],
  basketball: ["build", "captain"],
};

/** Which sports a new member could play now, and whether the opening day is still ahead. */
interface Opening {
  open: readonly ArenaSport[];
  soon: boolean;
}

/** One panel for each sport. A sport that is closed says when it opens. Choosing one changes the clubs, the players and how a round works below. */
function SportPanels({
  open,
  soon,
  sport,
  onPick,
}: Opening & {
  sport: ArenaSport;
  onPick: (sport: ArenaSport) => void;
}) {
  const { t } = useTranslation("fantasy-arena");
  return (
    <section className="space-y-4 pt-12 lg:space-y-5 lg:pt-20">
      <div className="space-y-2">
        <h2 className={h2}>{t("landing.sports.title")}</h2>
        <p className="text-[15px] text-muted-foreground lg:text-lg">{t("landing.sports.lead")}</p>
      </div>
      <ul className="grid grid-cols-3 gap-2.5 lg:gap-4">
        {ARENA_SPORTS.map((s) => (
          <li key={s} className="grid">
            <button
              type="button"
              aria-pressed={s === sport}
              aria-controls="arena-sport"
              onClick={() => onPick(s)}
              className={cn(
                "flex flex-col items-center gap-2 rounded-[22px] border-2 bg-card p-2 pb-3 text-center transition-colors lg:flex-row lg:items-end lg:gap-5 lg:rounded-[28px] lg:p-5 lg:text-left",
                s === sport ? "border-primary" : "border-transparent hover:border-white/30",
              )}
            >
              <img
                src={`/fantasy/player-${ARENA_SHOWCASE[s].face}.webp`}
                alt=""
                width={220}
                height={270}
                loading="lazy"
                className="h-auto w-full rounded-2xl lg:w-[140px]"
              />
              <span className="lg:pb-1">
                <span
                  className={cn(
                    "block font-display text-[15px] font-extrabold leading-tight tracking-[-0.02em] lg:text-[28px]",
                    s === sport && "text-primary",
                  )}
                >
                  {t(`sports.name.${s}`)}
                </span>
                <span className="mt-0.5 block text-[13px] leading-snug text-muted-foreground lg:mt-1.5 lg:text-base">
                  {t("landing.sports.daily", { time: ARENA_SHOWCASE[s].daily })}
                </span>
                {!open.includes(s) && (
                  <span className="mt-1.5 block text-[13px] font-bold leading-snug text-[var(--arena-gold)] lg:text-base">
                    {t(soon ? "landing.sports.opensShort" : "landing.sports.later")}
                  </span>
                )}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * The public page. Guests and members without access never see more of the Arena than this. It shows all three sports
 * (owner, 25 Dec 2026), and a sport that members cannot play yet says so.
 */
export function ArenaLanding({
  open,
  soon,
  extras,
}: Opening & { extras: Record<ArenaExtra, ExtraStage> }) {
  const { t } = useTranslation("fantasy-arena");
  const [sport, setSport] = useState<ArenaSport>("soccer");
  const [left, right, front] = ARENA_HERO;
  const { clubs, players } = ARENA_SHOWCASE[sport];
  const name = t(`sports.name.${sport}`);
  const { access, everyone } = useArenaStatus();
  const entry: Entry =
    access === "open" ? "play" : !everyone ? "wait" : access === "guest" ? "join" : "refused";
  const note = t(
    entry === "play" && everyone
      ? "landing.joinNote"
      : entry === "wait" && soon
        ? "landing.opens"
        : NOTE[entry],
  );
  return (
    <main className="stage arena overflow-hidden">
      <div className="mx-auto max-w-[1180px] px-5 pb-10 pt-7 lg:px-10 lg:pt-12">
        <section className="grid items-center gap-8 lg:grid-cols-[1.05fr_1fr] lg:gap-10">
          <div className="space-y-5 lg:space-y-7">
            <FeatureLogo Icon={Trophy} lead="Fantasy " accent="Arena" onInk />
            <h1 className="font-display text-[50px] font-black leading-[0.95] tracking-[-0.05em] lg:text-[84px]">
              {(["five", "rules", "city"] as const).map((k) => (
                <span key={k} className="lg:block">
                  {t(`landing.title.${k}`)}{" "}
                </span>
              ))}
            </h1>
            <p className="max-w-[480px] text-[17px] leading-normal text-muted-foreground lg:text-xl">
              {t("landing.lead")}
            </p>
            <div className="hidden items-center gap-5 lg:flex">
              <Cta entry={entry} />
              <span className="text-[15px] text-muted-foreground">{note}</span>
            </div>
          </div>
          <div className="relative mx-auto h-[250px] w-full max-w-[350px] lg:h-[400px] lg:max-w-[540px]">
            <div
              className="arena-in absolute left-0 top-10 w-[42%] lg:top-16"
              style={{ animationDelay: ".15s" }}
            >
              <img
                src={`/fantasy/player-${left}.webp`}
                alt=""
                width={220}
                height={270}
                className={`${shot} -rotate-[7deg]`}
              />
            </div>
            <div
              className="arena-in absolute right-0 top-10 w-[42%] lg:top-16"
              style={{ animationDelay: ".3s" }}
            >
              <img
                src={`/fantasy/player-${right}.webp`}
                alt=""
                width={220}
                height={270}
                className={`${shot} rotate-[7deg]`}
              />
            </div>
            <div className="arena-bob absolute left-1/4 top-0 w-1/2">
              <img
                src={`/fantasy/player-${front}.webp`}
                alt=""
                width={220}
                height={270}
                fetchPriority="high"
                className={`${shot} shadow-[0_18px_40px_rgba(0,0,0,.55)]`}
              />
            </div>
          </div>
          <div className="flex flex-col gap-2.5 text-center lg:hidden">
            <Cta entry={entry} />
            <span className="text-sm text-muted-foreground">{note}</span>
          </div>
        </section>

        <ExtraLinks stages={extras} />

        <SportPanels open={open} soon={soon} sport={sport} onPick={setSport} />

        <div id="arena-sport">
          <section className="space-y-5 pt-9 lg:pt-14">
            <h2 className={h2}>{t("landing.clubs")}</h2>
            <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
              {clubs.map(([slug, name]) => (
                <li
                  key={slug}
                  className="group grid place-items-center rounded-[20px] bg-card p-2.5"
                >
                  <img
                    src={`/fantasy/club-${slug}.webp`}
                    alt={name}
                    width={212}
                    height={208}
                    loading="lazy"
                    className="h-[136px] w-auto object-contain transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none lg:h-[150px]"
                  />
                </li>
              ))}
            </ul>
          </section>

          <section className="space-y-5 pt-12 lg:pt-20">
            <h2 className={h2}>{t("landing.players")}</h2>
            <div className="arena-marquee -mr-5 overflow-hidden lg:-mr-10">
              <ul key={sport} className="arena-slide flex w-max">
                {[...players, ...players].map(([slug, name, club], i) => (
                  <li
                    key={`${slug}-${i}`}
                    aria-hidden={i >= players.length}
                    className="mr-3.5 w-[168px] lg:w-[200px]"
                  >
                    <img
                      src={`/fantasy/player-${slug}.webp`}
                      alt=""
                      width={220}
                      height={270}
                      loading="lazy"
                      className={shot}
                    />
                    <p className="mt-2 font-display text-[17px] font-extrabold">{name}</p>
                    <p className="text-[13px] text-muted-foreground">{club}</p>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section className="mt-12 space-y-6 rounded-[28px] bg-primary px-5 py-7 text-primary-foreground lg:mt-20 lg:p-10">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className={h2}>{t("landing.how")}</h2>
              <p className="rounded-full bg-black/85 px-4 py-2 text-sm font-bold text-white">
                {open.includes(sport)
                  ? t("landing.sports.every", { sport: name, time: ARENA_SHOWCASE[sport].daily })
                  : t(soon ? "landing.sports.opens" : "landing.sports.opensLater", { sport: name })}
              </p>
            </div>
            <ol className="grid gap-5 lg:grid-cols-3 lg:gap-8">
              {STEPS.map((step, i) => (
                <li key={step} className="grid grid-cols-[36px_1fr] gap-2.5">
                  <span className="font-display text-3xl font-black leading-none">{i + 1}</span>
                  <span>
                    <span className="block font-display text-lg font-extrabold">
                      {t(`landing.steps.${step}.title`)}
                    </span>
                    <span className="mt-1 block text-[15px] leading-snug">
                      {t(
                        `landing.steps.${step}.${OWN_STEP[sport]?.includes(step) ? sport : "body"}`,
                      )}
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <ArenaExtras stages={extras} canPlay={entry === "play"} heading={h2} />

        <section className="space-y-4 pt-12 lg:pt-20">
          <h2 className={h2}>{t("landing.contests")}</h2>
          <div className="grid gap-3.5 md:grid-cols-3">
            {CONTESTS.map(([key, file, name, w, h]) => (
              <article
                key={key}
                className="flex flex-col items-center gap-3 rounded-3xl bg-card p-5 text-center"
              >
                <img
                  src={`/fantasy/${file}.webp`}
                  alt={name}
                  width={w}
                  height={h}
                  loading="lazy"
                  className="my-auto h-auto w-[250px] lg:w-[320px]"
                />
                <p className="text-[15px] leading-normal text-muted-foreground">
                  {t(`landing.${key}`)}
                </p>
              </article>
            ))}
            <article className="flex flex-col items-center gap-3 rounded-3xl bg-card p-5 text-center">
              <img
                src="/fantasy/badge-triple-threat.webp"
                alt={t("badges.name.triple_threat")}
                width={188}
                height={184}
                loading="lazy"
                className="my-auto h-auto w-[188px]"
              />
              <p className="text-[15px] leading-normal text-muted-foreground">
                {t("landing.triple")}
              </p>
            </article>
          </div>
        </section>

        <footer className="mt-10 space-y-2 text-center">
          <p className="text-xs text-muted-foreground">{t("invented")}</p>
          <RgNotice variant="compact" />
        </footer>
      </div>
    </main>
  );
}

/** The same page at an address inside the Arena, where no loader has looked up what is open. */
export function ArenaLandingInside() {
  const [open, setOpen] = useState<readonly ArenaSport[]>([]);
  const [extras, setExtras] = useState<readonly ArenaExtra[]>([]);
  useEffect(() => {
    let live = true;
    void openArenaSports().then((sports) => live && setOpen(sports));
    void openArenaExtras().then((found) => live && setExtras(found));
    return () => {
      live = false;
    };
  }, []);
  return <ArenaLanding open={open} soon={beforeOpening()} extras={extraStages(extras)} />;
}
