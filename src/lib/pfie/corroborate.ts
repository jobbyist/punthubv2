/**
 * Corroboration: plain arithmetic on accepted observations. No model is involved in deciding what is true.
 *
 * - The competition's official site is authoritative for kick-off, status and score.
 * - Without it, a fact is verified only when two different sites state exactly the same thing.
 * - A page that prints a time without a zone can CONFIRM a time another site states with a zone, when one of its
 *   plausible zones (UTC, UK, CET, SAST) gives exactly that instant. It never sets a time on its own.
 * - A time stated with a zone by one TRUSTED site (established sports media, see provider.ts) is accepted when a
 *   different site lists the same match on the same printed date and nobody states a different time. The match and
 *   its date are then corroborated by two sites; the exact time rests on one reputable outlet. Sites outside the
 *   trusted list never set a time this way.
 * - A time from a zone INFERRED from the site (a national outlet such as a .es or .it site, or the official site read
 *   in the league's home zone) never decides on its own, not even for the official site: it is verified only when a
 *   second, different site gives the same instant (inferred or as a zone-less candidate), or it confirms a time
 *   another site printed with a zone.
 * - Exception for speed (owner, 12 Dec 2026): a FINAL SCORE printed by a structured scoreboard feed (ESPN's API,
 *   matched line by line in code, see espn.ts) is verified on its own when no official or trusted source states a
 *   different score and nobody reports the match postponed, abandoned or cancelled. Kick-off times and
 *   postponements still need the usual rule.
 * - Sites that disagree (and no official statement) make the fact disputed. Disputed and single-source facts are
 *   kept in the audit tables and never reach public.fixtures.
 */
import { isGenericTeamName, normaliseTeam, resolveTeam, teamSlug } from "./teams";
import type { Decision, KnownFixture, Observation, Verdict } from "./types";
import { publisherKey } from "./publisher-identity";

interface Cluster {
  home: string;
  away: string;
  observations: Observation[];
}

function agree<T>(values: { value: T; domain: string }[]): { value: T; verdict: Verdict } | null {
  if (values.length === 0) return null;
  const groups = new Map<string, Set<string>>();
  for (const v of values) {
    const key = JSON.stringify(v.value);
    groups.set(key, (groups.get(key) ?? new Set()).add(publisherKey(v.domain)));
  }
  if (groups.size > 1) return { value: values[0]!.value, verdict: "disputed" };
  const [key, domains] = [...groups.entries()][0]!;
  return { value: JSON.parse(key) as T, verdict: domains.size >= 2 ? "verified" : "single_source" };
}

function decide<T>(
  observations: Observation[],
  pick: (o: Observation) => T | null,
  options: { feedSettles?: boolean } = {},
): { value: T; verdict: Verdict } | null {
  const stated = observations
    .map((o) => ({ value: pick(o), domain: o.domain, tier: o.tier, feed: o.feedFinal === true }))
    .filter(
      (v): v is { value: T; domain: string; tier: Observation["tier"]; feed: boolean } =>
        v.value !== null,
    );
  // "Other" sources are useful for discovery and audit, but never count as verification.
  const eligible = stated.filter((v) => v.tier !== "other");
  const official = eligible.filter((v) => v.tier === "official");
  if (official.length > 0) {
    const result = agree(official);
    // Official pages that contradict each other are a dispute; one official statement is enough otherwise.
    return (
      result && {
        value: result.value,
        verdict: result.verdict === "disputed" ? "disputed" : "verified",
      }
    );
  }
  const trusted = agree(eligible.filter((v) => v.tier === "trusted"));
  // Fast settlement (owner, 12 Dec 2026): a final printed by a structured scoreboard feed, checked in code, settles
  // on its own when no official or trusted source states a different score. Any disagreement is still a dispute.
  // Publisher identity (publisherKey in agree) only decides whether sources agree. The feed check below matches on
  // the observation's own feedFinal flag and value, never on its domain, so a feed served from another host still
  // settles, and a feed final that differs from what trusted sources agree on never does.
  if (
    options.feedSettles &&
    trusted?.verdict === "single_source" &&
    eligible.some((v) => v.feed && JSON.stringify(v.value) === JSON.stringify(trusted.value))
  ) {
    return { value: trusted.value, verdict: "verified" };
  }
  return trusted;
}

export function corroborate(input: {
  competitionKey: string;
  season: number;
  observations: Observation[];
  known: KnownFixture[];
}): { decisions: Decision[]; ambiguous: Observation[] } {
  const registry: string[] = [...new Set(input.known.flatMap((k) => [k.home, k.away]))];
  const clusters = new Map<string, Cluster>();
  const ambiguous: Observation[] = [];
  const tierOrder = { official: 0, trusted: 1, other: 2 } as const;
  const ordered = [...input.observations].sort((a, b) => tierOrder[a.tier] - tierOrder[b.tier]);

  // Names from the official site (seen first) become the canonical spelling for teams not already known.
  const canonical = (name: string): string | null => {
    const hit = resolveTeam(name, registry);
    if (hit === "ambiguous" || isGenericTeamName(name)) return null;
    if (hit) return hit;
    registry.push(name);
    return name;
  };

  for (const o of ordered) {
    const home = canonical(o.home);
    const away = canonical(o.away);
    if (!home || !away || home === away) {
      ambiguous.push(o);
      continue;
    }
    const key = `${home}|${away}`;
    const cluster = clusters.get(key) ?? { home, away, observations: [] };
    cluster.observations.push(o);
    clusters.set(key, cluster);
  }

  const decisions: Decision[] = [];
  for (const c of clusters.values()) {
    // Printed (or fixed-site) zones decide first; inferred zones only corroborate (see below).
    const printed = (o: Observation) => (o.kickoffInferred ? null : o.kickoffUtc);
    const inferredObs = c.observations.filter((o) => o.kickoffInferred && o.kickoffUtc);
    let kickoff = decide(c.observations, printed);
    if (kickoff?.verdict === "single_source") {
      const stated = kickoff.value;
      const statedBy = new Set(
        c.observations.filter((o) => printed(o) === stated).map((o) => publisherKey(o.domain)),
      );
      const confirmed = c.observations.some(
        (o) =>
          !statedBy.has(publisherKey(o.domain)) &&
          !printed(o) &&
          // An inferred page keeps its plausible instants too, so it can confirm in any of them (as a zone-less
          // page could before inferred zones existed).
          ((o.kickoffInferred &&
            (o.kickoffUtc === stated || (o.kickoffCandidates ?? []).includes(stated))) ||
            (!o.kickoffUtc && (o.kickoffCandidates ?? []).includes(stated))),
      );
      if (confirmed) kickoff = { value: stated, verdict: "verified" };
      else {
        const statedObs = c.observations.filter((o) => printed(o) === stated);
        const trustedStated = statedObs.some((o) => o.tier === "trusted");
        const dates = new Set(statedObs.map((o) => o.date));
        const sameDateElsewhere = c.observations.some(
          (o) => !statedBy.has(o.domain) && !o.kickoffUtc && dates.has(o.date),
        );
        // An inferred time that contradicts the stated one blocks this weaker rule.
        const inferredConflict = inferredObs.some(
          (o) => !statedBy.has(publisherKey(o.domain)) && o.kickoffUtc !== stated,
        );
        if (trustedStated && sameDateElsewhere && !inferredConflict)
          kickoff = { value: stated, verdict: "verified" };
      }
    }
    if (!kickoff && inferredObs.length > 0) {
      // No page prints a zone: two different sites whose inferred instants agree (national outlets, the official
      // site in the league's home zone), or one inferred instant that a zone-less page confirms. Any disagreement
      // between inferred instants is a dispute.
      const groups = new Map<string, Set<string>>();
      for (const o of inferredObs)
        groups.set(
          o.kickoffUtc!,
          (groups.get(o.kickoffUtc!) ?? new Set()).add(publisherKey(o.domain)),
        );
      const [value, domains] = [...groups.entries()][0]!;
      if (groups.size > 1) kickoff = { value, verdict: "disputed" };
      else {
        const confirmedByCandidate = c.observations.some(
          (o) =>
            !domains.has(publisherKey(o.domain)) &&
            !o.kickoffUtc &&
            (o.kickoffCandidates ?? []).includes(value),
        );
        kickoff = {
          value,
          verdict: domains.size >= 2 || confirmedByCandidate ? "verified" : "single_source",
        };
      }
    }
    // Match stored rows by canonical team identity, not just display spelling. Prefer the closest
    // kick-off, then an unresolved duplicate over a finished alias row so syncResults can reconcile
    // every provider_ref for the same match.
    const targetKickoff =
      kickoff?.value ?? c.observations.find((o) => o.kickoffUtc)?.kickoffUtc ?? null;
    const matchingFixtures = input.known
      .filter(
        (fixture) =>
          normaliseTeam(fixture.home) === normaliseTeam(c.home) &&
          normaliseTeam(fixture.away) === normaliseTeam(c.away),
      )
      .sort((a, b) => {
        const distance = (fixture: KnownFixture) => {
          if (!targetKickoff) return 0;
          const value = Math.abs(Date.parse(fixture.kickoffAt) - Date.parse(targetKickoff));
          return Number.isFinite(value) ? value : Number.MAX_SAFE_INTEGER;
        };
        const byKickoff = distance(a) - distance(b);
        if (byKickoff !== 0) return byKickoff;
        return Number(a.status === "finished") - Number(b.status === "finished");
      });
    const existing = matchingFixtures[0] ?? null;

    const final = decide(
      c.observations.filter((o) => o.status === "finished"),
      (o) => (o.homeScore !== null && o.awayScore !== null ? [o.homeScore, o.awayScore] : null),
      { feedSettles: true },
    );
    const off = decide(
      c.observations.filter((o) => ["postponed", "abandoned", "cancelled"].includes(o.status)),
      (o) => o.status,
    );
    // A match some sites call finished and others call postponed is disputed whatever the counts say.
    const conflict = final !== null && off !== null;

    let status: Decision["status"] = existing?.status ?? "scheduled";
    let statusVerdict: Verdict = "verified";
    let homeScore: number | null = null;
    let awayScore: number | null = null;
    if (conflict) statusVerdict = "disputed";
    else if (final) {
      statusVerdict = final.verdict;
      if (final.verdict === "verified") {
        status = "finished";
        [homeScore, awayScore] = [final.value[0] ?? null, final.value[1] ?? null];
      }
    } else if (off) {
      statusVerdict = off.verdict;
      if (off.verdict === "verified") status = off.value;
    }

    const kickoffVerified = kickoff?.verdict === "verified";
    const kickoffAt = kickoffVerified && kickoff ? kickoff.value : (existing?.kickoffAt ?? null);
    const kickoffVerdict: Verdict = kickoff?.verdict ?? "single_source";

    let publish = true;
    let reason = "ok";
    if (!kickoffAt) {
      publish = false;
      reason = kickoff ? `kick-off ${kickoff.verdict}` : "no kick-off time with a known time zone";
    } else if (statusVerdict !== "verified") {
      // Keep an existing fixture as it is; a new one is still worth listing if its kick-off is verified.
      publish = !existing && kickoffVerified;
      reason = `result ${statusVerdict}`;
      status = existing?.status ?? "scheduled";
      homeScore = awayScore = null;
    } else if (existing && !kickoffVerified && status === existing.status) {
      publish = false;
      reason = "nothing new verified";
    }
    // "Finished" carried over from the stored row, with no score verified in this run, must never be written
    // back: it would blank the stored score.
    if (status === "finished" && homeScore === null) publish = false;
    if (status === "finished" && homeScore === null && reason === "ok")
      reason = "nothing new verified";

    decisions.push({
      home: c.home,
      away: c.away,
      providerRef:
        existing?.providerRef ??
        `${input.competitionKey}:${input.season}:${teamSlug(c.home)}:${teamSlug(c.away)}`,
      kickoffAt,
      kickoffVerdict,
      status,
      statusVerdict,
      homeScore,
      awayScore,
      publish,
      reason,
      sources: [...new Set(c.observations.map((o) => o.domain))],
    });
  }
  return { decisions, ambiguous };
}
