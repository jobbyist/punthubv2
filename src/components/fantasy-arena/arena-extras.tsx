import { Link } from "@tanstack/react-router";
import { ArrowRight, BookOpen, Layers, Swords, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import {
  ARENA_EXTRAS,
  FACEOFF_CREDITS,
  FACEOFF_FREE_ENTRIES,
  RARE_CARD_BOOST,
  RARE_CARD_POINTS,
  RARE_CARDS,
  STORY_FULL_CREDITS,
  type ArenaExtra,
  type ExtraStage,
} from "@/lib/arena-showcase";
import { ARENA_SPORTS } from "@/lib/fantasy-rules";
import { cn } from "@/lib/utils";

type Stages = Record<ArenaExtra, ExtraStage>;

const ANCHOR: Record<ArenaExtra, string> = {
  story: "story-mode",
  faceoff: "face-off",
  cards: "rare-cards",
};
const ICON: Record<ArenaExtra, LucideIcon> = { story: BookOpen, faceoff: Swords, cards: Layers };
const PLAY: Record<ArenaExtra, string> = {
  story: "/fantasy-arena/play/story",
  faceoff: "/fantasy-arena/play/face-off",
  cards: "/fantasy-arena/play/cards",
};

/** Under the hero: the three things on this page besides the daily rounds, and when each opens. */
export function ExtraLinks({ stages }: { stages: Stages }) {
  const { t } = useTranslation("fantasy-arena");
  return (
    <ul className="grid gap-2.5 pt-7 md:grid-cols-3 lg:gap-4 lg:pt-14">
      {ARENA_EXTRAS.map((key) => {
        const Icon = ICON[key];
        return (
          <li key={key}>
            <a
              href={`#${ANCHOR[key]}`}
              className="flex items-center gap-3.5 rounded-[22px] bg-card p-4 transition-colors hover:bg-muted lg:p-5"
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary/15 text-primary">
                <Icon className="size-5" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-display text-lg font-extrabold leading-tight tracking-[-0.02em]">
                  {t(`landing.${key}.name`)}
                </span>
                <span
                  className={cn(
                    "block text-sm font-bold",
                    stages[key] === "live" ? "text-primary" : "text-[var(--arena-gold)]",
                  )}
                >
                  {t(`landing.stage.${stages[key]}`)}
                </span>
              </span>
              <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            </a>
          </li>
        );
      })}
    </ul>
  );
}

function Panel({
  extra,
  stage,
  canPlay,
  heading,
  art,
  children,
}: {
  extra: ArenaExtra;
  stage: ExtraStage;
  canPlay: boolean;
  heading: string;
  art: ReactNode;
  children: ReactNode;
}) {
  const { t } = useTranslation("fantasy-arena");
  return (
    <section
      id={ANCHOR[extra]}
      aria-labelledby={`${ANCHOR[extra]}-title`}
      className={cn(
        "mt-12 grid scroll-mt-24 items-center gap-7 rounded-[28px] bg-card p-5 lg:mt-20 lg:gap-12 lg:p-10",
        extra === "story" ? "lg:grid-cols-[340px_1fr]" : "lg:grid-cols-2",
      )}
    >
      <div className={cn("grid place-items-center", extra === "faceoff" && "lg:order-last")}>
        {art}
      </div>
      <div className="space-y-5">
        <p
          className={cn(
            "w-fit rounded-full px-4 py-2 text-sm font-bold",
            stage === "live"
              ? "bg-primary text-primary-foreground"
              : "bg-[var(--arena-gold)] text-black",
          )}
        >
          {t(`landing.stage.${stage}`)}
        </p>
        <h2 id={`${ANCHOR[extra]}-title`} className={heading}>
          {t(`landing.${extra}.title`)}
        </h2>
        {children}
        {stage === "live" && canPlay && (
          <Button asChild size="lg" className="h-[52px] rounded-2xl px-6 text-base font-bold">
            <Link to={PLAY[extra] as never}>
              {t(`landing.${extra}.open`)} <ArrowRight className="ml-2 size-4" aria-hidden />
            </Link>
          </Button>
        )}
      </div>
    </section>
  );
}

/** The two coaches' best players, face to face. */
const FACEOFF = ["mokoena", "mahlaba"] as const;

const body = "text-[17px] leading-normal text-muted-foreground";
const tile = "rounded-[20px] bg-muted p-4";

function Tile({ title, children }: { title: string; children: ReactNode }) {
  return (
    <li className={tile}>
      <span className="block font-display text-lg font-extrabold">{title}</span>
      <span className="mt-1 block text-[15px] leading-snug text-muted-foreground">{children}</span>
    </li>
  );
}

/** Story Mode, Face-Off and rare cards on the public page. Each says for itself whether members can use it yet. */
export function ArenaExtras({
  stages,
  canPlay,
  heading,
}: {
  stages: Stages;
  /** Members inside the Arena get a button straight to it. */
  canPlay: boolean;
  heading: string;
}) {
  const { t } = useTranslation("fantasy-arena");
  return (
    <>
      <Panel
        extra="story"
        stage={stages.story}
        canPlay={canPlay}
        heading={heading}
        art={
          <img
            src="/fantasy/story-tunnel-vision.webp"
            alt={t("landing.story.alt")}
            width={520}
            height={735}
            loading="lazy"
            className="h-auto w-full max-w-[260px] rounded-[20px] shadow-[0_18px_40px_rgba(0,0,0,.55)] lg:max-w-none"
          />
        }
      >
        <p className={body}>{t("landing.story.body")}</p>
        <ul className="grid gap-2.5 sm:grid-cols-2">
          <Tile title={t("landing.story.free.title")}>{t("landing.story.free.body")}</Tile>
          <Tile title={t("landing.story.full.title", { price: STORY_FULL_CREDITS })}>
            {t("landing.story.full.body")}
          </Tile>
        </ul>
        <p className="text-[15px] text-muted-foreground">{t("landing.story.note")}</p>
      </Panel>

      <Panel
        extra="faceoff"
        stage={stages.faceoff}
        canPlay={canPlay}
        heading={heading}
        art={
          <div className="relative flex w-full max-w-[460px] items-center justify-center py-3">
            {FACEOFF.map((slug, i) => (
              <img
                key={slug}
                src={`/fantasy/player-${slug}.webp`}
                alt=""
                width={220}
                height={270}
                loading="lazy"
                className={cn(
                  "h-auto w-[48%] rounded-[20px]",
                  i === 0 ? "-mr-2 -rotate-6" : "-ml-2 rotate-6",
                )}
              />
            ))}
            <span
              aria-hidden
              className="absolute left-1/2 top-1/2 grid size-20 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-[6px] border-card bg-[var(--arena-gold)] font-display text-2xl font-black text-black lg:size-24 lg:text-3xl"
            >
              VS
            </span>
          </div>
        }
      >
        <p className={body}>{t("landing.faceoff.body")}</p>
        <ul className="grid gap-2.5 sm:grid-cols-2">
          <Tile title={t("landing.faceoff.practice.title")}>
            {t("landing.faceoff.practice.body")}
          </Tile>
          <Tile title={t("landing.faceoff.mate.title")}>
            {t("landing.faceoff.mate.body", { free: FACEOFF_FREE_ENTRIES, price: FACEOFF_CREDITS })}
          </Tile>
        </ul>
        <p className="text-[15px] text-muted-foreground">{t("landing.faceoff.note")}</p>
      </Panel>

      <Panel
        extra="cards"
        stage={stages.cards}
        canPlay={canPlay}
        heading={heading}
        art={
          <img
            src="/fantasy/rare-cards.webp"
            alt={t("landing.cards.alt")}
            width={900}
            height={640}
            loading="lazy"
            draggable={false}
            className="h-auto w-full select-none"
          />
        }
      >
        <p className={body}>{t("landing.cards.body", { count: RARE_CARDS })}</p>
        <dl className="grid grid-cols-3 gap-2.5">
          {ARENA_SPORTS.map((s) => (
            <div key={s} className={cn(tile, "flex flex-col-reverse justify-end px-3 text-center")}>
              <dt className="text-[13px] leading-snug text-muted-foreground">
                {t(`landing.cards.points.${s}`)}
              </dt>
              <dd className="font-display text-[30px] font-black leading-none tracking-[-0.03em] text-primary tnum lg:text-[38px]">
                {RARE_CARD_POINTS[s]}
              </dd>
            </div>
          ))}
        </dl>
        <p className={body}>{t("landing.cards.boost", { boost: RARE_CARD_BOOST })}</p>
        <p className="text-[15px] text-muted-foreground">{t("landing.cards.note")}</p>
      </Panel>
    </>
  );
}
