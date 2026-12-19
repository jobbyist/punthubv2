import { Award, BarChart3, Crown, Newspaper, Shield, Swords, Trophy } from "lucide-react";
import { useTranslation } from "react-i18next";

import type { LeagueNewsItem } from "@/lib/competitions/hub-data";
import {
  longestRun,
  PSL_AWARDS_2025_26,
  PSL_AWARDS_SOURCE,
  PSL_CHAMPIONS,
  PSL_CHAMPIONS_SOURCE,
  PSL_TOP_SCORERS,
  titlesByClub,
} from "@/lib/competitions/psl-history";
import { siteName } from "@/lib/competitions/psl-news";
import type { LeagueGoalStats, TeamGoals } from "@/lib/competitions/psl-stats";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

function SectionTitle({
  id,
  icon: Icon,
  title,
  lead,
}: {
  id: string;
  icon: typeof Trophy;
  title: string;
  lead?: string;
}) {
  return (
    <div>
      <h2 id={id} className="flex items-center gap-2 text-lg">
        <Icon className="size-5 text-primary" aria-hidden="true" />
        {title}
      </h2>
      {lead && <p className="mt-1 text-xs text-muted-foreground">{lead}</p>}
    </div>
  );
}

function Source({ name, url, asOf }: { name: string; url: string; asOf?: string }) {
  const { t } = useTranslation("competitions");
  return (
    <p className="text-[11px] text-muted-foreground">
      {asOf ? t("pslStats.sourceAsOf", { date: formatDate(asOf) }) : t("pslStats.source")}{" "}
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="underline hover:text-primary"
      >
        {name}
      </a>
    </p>
  );
}

function Highlight({
  label,
  team,
  value,
  detail,
  icon: Icon,
  tone,
}: {
  label: string;
  team: TeamGoals;
  value: number;
  detail: string;
  icon: typeof Trophy;
  tone: "good" | "bad";
}) {
  return (
    <div className="card-surface flex flex-col gap-1 p-4">
      <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
        <Icon
          className={cn("size-3.5", tone === "good" ? "text-primary" : "text-muted-foreground")}
          aria-hidden="true"
        />
        {label}
      </p>
      <p className="font-display text-base font-extrabold leading-tight">{team.team}</p>
      <p className="tnum text-2xl font-extrabold">{value}</p>
      <p className="tnum text-xs text-muted-foreground">{detail}</p>
    </div>
  );
}

/** Best and worst attack and defence, a goals chart per team and the per-match table, from the verified table. */
export function PslGoalStats({
  stats,
  source,
  updatedAt,
}: {
  stats: LeagueGoalStats;
  source: { name: string; url: string } | null;
  updatedAt: string | null;
}) {
  const { t } = useTranslation("competitions");
  const max = Math.max(1, ...stats.teams.map((s) => Math.max(s.scored, s.conceded)));
  const per = (n: number) => t("pslStats.perMatch", { value: n.toFixed(2) });
  return (
    <section aria-labelledby="psl-goal-stats" className="space-y-4">
      <SectionTitle
        id="psl-goal-stats"
        icon={BarChart3}
        title={t("pslStats.goals.title")}
        lead={t("pslStats.goals.lead", {
          goals: stats.totalGoals,
          matches: stats.matches,
          perMatch: stats.goalsPerMatch.toFixed(2),
        })}
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Highlight
          label={t("pslStats.goals.bestAttack")}
          team={stats.bestAttack}
          value={stats.bestAttack.scored}
          detail={per(stats.bestAttack.scoredPerGame)}
          icon={Swords}
          tone="good"
        />
        <Highlight
          label={t("pslStats.goals.worstAttack")}
          team={stats.worstAttack}
          value={stats.worstAttack.scored}
          detail={per(stats.worstAttack.scoredPerGame)}
          icon={Swords}
          tone="bad"
        />
        <Highlight
          label={t("pslStats.goals.bestDefence")}
          team={stats.bestDefence}
          value={stats.bestDefence.conceded}
          detail={t("pslStats.concededPerMatch", {
            value: stats.bestDefence.concededPerGame.toFixed(2),
          })}
          icon={Shield}
          tone="good"
        />
        <Highlight
          label={t("pslStats.goals.worstDefence")}
          team={stats.worstDefence}
          value={stats.worstDefence.conceded}
          detail={t("pslStats.concededPerMatch", {
            value: stats.worstDefence.concededPerGame.toFixed(2),
          })}
          icon={Shield}
          tone="bad"
        />
      </div>

      <figure className="card-surface p-4">
        <figcaption className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold">
          {t("pslStats.goals.chart")}
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <span className="inline-block size-2.5 bg-primary" aria-hidden="true" />
            {t("pslStats.goals.scored")}
          </span>
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <span className="inline-block size-2.5 bg-muted-foreground/60" aria-hidden="true" />
            {t("pslStats.goals.conceded")}
          </span>
        </figcaption>
        <ul className="mt-3 space-y-2">
          {stats.teams.map((s) => (
            <li
              key={s.team}
              className="grid grid-cols-[minmax(0,9rem)_1fr] items-center gap-3 text-xs"
              aria-label={t("pslStats.goals.rowLabel", {
                team: s.team,
                scored: s.scored,
                conceded: s.conceded,
              })}
            >
              <span className="truncate font-semibold">{s.team}</span>
              <span className="space-y-0.5" aria-hidden="true">
                <span className="flex items-center gap-1.5">
                  <span
                    className="h-2.5 bg-primary"
                    style={{ width: `${(s.scored / max) * 100}%` }}
                  />
                  <span className="tnum text-[10px] text-muted-foreground">{s.scored}</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <span
                    className="h-2.5 bg-muted-foreground/60"
                    style={{ width: `${(s.conceded / max) * 100}%` }}
                  />
                  <span className="tnum text-[10px] text-muted-foreground">{s.conceded}</span>
                </span>
              </span>
            </li>
          ))}
        </ul>
      </figure>

      <div className="card-surface overflow-x-auto">
        <table className="w-full min-w-[480px] text-sm">
          <caption className="px-4 pt-3 text-left text-xs font-semibold">
            {t("pslStats.goals.table")}
          </caption>
          <thead>
            <tr className="border-b border-border text-left text-[11px] uppercase tracking-wide text-muted-foreground">
              <th scope="col" className="px-4 py-2">
                {t("pslStats.col.team")}
              </th>
              <th scope="col" className="px-2 py-2 text-right">
                {t("pslStats.col.played")}
              </th>
              <th scope="col" className="px-2 py-2 text-right">
                {t("pslStats.col.scored")}
              </th>
              <th scope="col" className="px-2 py-2 text-right">
                {t("pslStats.col.conceded")}
              </th>
              <th scope="col" className="px-2 py-2 text-right">
                {t("pslStats.col.scoredPer")}
              </th>
              <th scope="col" className="px-4 py-2 text-right">
                {t("pslStats.col.concededPer")}
              </th>
            </tr>
          </thead>
          <tbody>
            {stats.teams.map((s) => (
              <tr key={s.team} className="border-b border-border last:border-0">
                <th scope="row" className="px-4 py-2 text-left font-semibold">
                  {s.position}. {s.team}
                </th>
                <td className="tnum px-2 py-2 text-right">{s.played}</td>
                <td className="tnum px-2 py-2 text-right">{s.scored}</td>
                <td className="tnum px-2 py-2 text-right">{s.conceded}</td>
                <td className="tnum px-2 py-2 text-right">{s.scoredPerGame.toFixed(2)}</td>
                <td className="tnum px-4 py-2 text-right">{s.concededPerGame.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {source && (
        <Source name={source.name} url={source.url} {...(updatedAt ? { asOf: updatedAt } : {})} />
      )}
    </section>
  );
}

/** This season's leading scorers (dated snapshot from the official PSL site). */
export function PslTopScorers() {
  const { t } = useTranslation("competitions");
  const max = Math.max(1, ...PSL_TOP_SCORERS.rows.map((r) => r.goals));
  return (
    <section aria-labelledby="psl-top-scorers" className="space-y-3">
      <SectionTitle id="psl-top-scorers" icon={Trophy} title={t("pslStats.scorers.title")} />
      <ol className="card-surface divide-y divide-border">
        {PSL_TOP_SCORERS.rows.map((r) => (
          <li
            key={r.player}
            className="grid grid-cols-[2rem_1fr_auto] items-center gap-3 px-4 py-2.5 text-sm"
          >
            <span className="tnum text-xs font-bold text-muted-foreground">{r.rank}</span>
            <span className="min-w-0">
              <span className="block truncate font-semibold">{r.player}</span>
              <span className="block truncate text-xs text-muted-foreground">{r.club}</span>
              <span
                className="mt-1 block h-1.5 bg-primary"
                style={{ width: `${(r.goals / max) * 100}%` }}
                aria-hidden="true"
              />
            </span>
            <span className="tnum font-display text-lg font-extrabold">
              {r.goals}
              <span className="sr-only"> {t("pslStats.scorers.goals", { count: r.goals })}</span>
            </span>
          </li>
        ))}
      </ol>
      <Source
        name={PSL_TOP_SCORERS.source.name}
        url={PSL_TOP_SCORERS.source.url}
        asOf={PSL_TOP_SCORERS.asOf}
      />
    </section>
  );
}

/** Players of the season: the 2025/26 PSL Awards. */
export function PslAwards() {
  const { t } = useTranslation("competitions");
  return (
    <section aria-labelledby="psl-awards" className="space-y-3">
      <SectionTitle
        id="psl-awards"
        icon={Award}
        title={t("pslStats.awards.title")}
        lead={t("pslStats.awards.lead")}
      />
      <dl className="card-surface divide-y divide-border">
        {PSL_AWARDS_2025_26.map((a) => (
          <div key={a.key} className="grid grid-cols-[1fr_auto] gap-3 px-4 py-2.5 text-sm">
            <dt className="text-muted-foreground">{t(`pslStats.awards.${a.key}`)}</dt>
            <dd className="text-right">
              <span className="block font-semibold">{a.winner}</span>
              <span className="block text-xs text-muted-foreground">
                {a.note
                  ? t("pslStats.awards.withGoals", { club: a.club, count: Number(a.note) })
                  : a.club}
              </span>
            </dd>
          </div>
        ))}
      </dl>
      <Source name={PSL_AWARDS_SOURCE.name} url={PSL_AWARDS_SOURCE.url} />
    </section>
  );
}

/** League winners since 1996/97: titles per club as a chart, the run record and every season. */
export function PslChampions() {
  const { t } = useTranslation("competitions");
  const clubs = titlesByClub();
  const run = longestRun();
  const max = Math.max(1, ...clubs.map((c) => c.titles));
  const latest = PSL_CHAMPIONS[PSL_CHAMPIONS.length - 1]!;
  return (
    <section aria-labelledby="psl-champions" className="space-y-4">
      <SectionTitle
        id="psl-champions"
        icon={Crown}
        title={t("pslStats.champions.title")}
        lead={t("pslStats.champions.lead", {
          seasons: PSL_CHAMPIONS.length,
          club: latest.club,
          season: latest.season,
          runClub: run.club,
          runCount: run.seasons,
          runFrom: run.from,
          runTo: run.to,
        })}
      />
      <figure className="card-surface p-4">
        <figcaption className="text-xs font-semibold">{t("pslStats.champions.chart")}</figcaption>
        <ul className="mt-3 space-y-2">
          {clubs.map((c) => (
            <li
              key={c.club}
              className="grid grid-cols-[minmax(0,9rem)_1fr] items-center gap-3 text-xs"
            >
              <span className="truncate font-semibold">{c.club}</span>
              <span className="flex items-center gap-1.5">
                <span
                  className="h-3 bg-primary"
                  style={{ width: `${(c.titles / max) * 70}%` }}
                  aria-hidden="true"
                />
                <span className="tnum whitespace-nowrap font-bold">
                  {t("pslStats.champions.titles", { count: c.titles })}
                </span>
                <span className="whitespace-nowrap text-[10px] text-muted-foreground">
                  {t("pslStats.champions.last", { season: c.last })}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </figure>
      <details className="card-surface group">
        <summary className="cursor-pointer px-4 py-3 text-sm font-semibold">
          {t("pslStats.champions.all")}
        </summary>
        <table className="w-full text-sm">
          <caption className="sr-only">{t("pslStats.champions.all")}</caption>
          <thead>
            <tr className="border-y border-border text-left text-[11px] uppercase tracking-wide text-muted-foreground">
              <th scope="col" className="px-4 py-2">
                {t("pslStats.col.season")}
              </th>
              <th scope="col" className="px-4 py-2">
                {t("pslStats.col.champion")}
              </th>
            </tr>
          </thead>
          <tbody>
            {[...PSL_CHAMPIONS].reverse().map((c) => (
              <tr key={c.season} className="border-b border-border last:border-0">
                <th
                  scope="row"
                  className="tnum px-4 py-1.5 text-left font-normal text-muted-foreground"
                >
                  {c.season}
                </th>
                <td className="px-4 py-1.5 font-semibold">{c.club}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
      <Source name={PSL_CHAMPIONS_SOURCE.name} url={PSL_CHAMPIONS_SOURCE.url} />
    </section>
  );
}

/** The latest PSL headlines from trusted football sites, each opening on the publisher's own site. */
export function PslNews({ items }: { items: LeagueNewsItem[] }) {
  const { t } = useTranslation("competitions");
  return (
    <section aria-labelledby="psl-news" className="space-y-3">
      <SectionTitle id="psl-news" icon={Newspaper} title={t("news.title")} lead={t("news.lead")} />
      {items.length === 0 ? (
        <p className="border border-dashed border-border p-3 text-sm text-muted-foreground">
          {t("news.empty")}
        </p>
      ) : (
        <ul className="card-surface divide-y divide-border">
          {items.map((n) => (
            <li key={n.url}>
              <a
                href={n.url}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="block px-4 py-3 hover:bg-muted"
              >
                <span className="block text-sm font-semibold leading-snug">{n.title}</span>
                <span className="mt-1 block text-xs text-muted-foreground">
                  {siteName(n.source_domain)}
                  {n.published_at ? ` · ${formatDate(n.published_at)}` : ""}
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
      <p className="text-[11px] text-muted-foreground">{t("news.fine")}</p>
    </section>
  );
}
