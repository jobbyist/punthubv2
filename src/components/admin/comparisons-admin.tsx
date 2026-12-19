import { useMemo, useState } from "react";

import { formatDate } from "@/lib/format";
import {
  OUTPERFORM_PLAYS,
  PUNTR_SNAPSHOT,
  PUNTR_STRENGTHS,
  RESEARCH_CHECKED,
  RIVAL_TYPE_LABEL,
  RIVALS,
  SUPERBRU_COMPARISON,
  SUPERBRU_STRENGTHS,
  WATCH_NOTES,
  type Edge,
  type RivalType,
} from "@/lib/competitors/rivals";

const panel = "card-surface p-5";

const EDGE_LABEL: Record<Edge, string> = { puntr: "Puntr", superbru: "Superbru", even: "Even" };
const EDGE_CLASS: Record<Edge, string> = {
  puntr: "border-primary/40 bg-primary/10 text-primary",
  superbru: "border-border bg-muted text-foreground",
  even: "border-border bg-card text-muted-foreground",
};

/** Admin > Comparisons: Puntr vs Superbru side by side, then the wider rival list. Research is static, dated data. */
export function ComparisonsTab() {
  const [type, setType] = useState<RivalType | "all">("all");
  const [query, setQuery] = useState("");
  const tally = useMemo(() => {
    const out: Record<Edge, number> = { puntr: 0, superbru: 0, even: 0 };
    for (const row of SUPERBRU_COMPARISON) out[row.edge] += 1;
    return out;
  }, []);
  const rivals = useMemo(() => {
    const q = query.trim().toLowerCase();
    return RIVALS.filter((r) => type === "all" || r.type === type).filter(
      (r) =>
        !q ||
        [r.name, r.features, r.sports, r.prizes, r.pricing].some((s) =>
          s.toLowerCase().includes(q),
        ),
    );
  }, [type, query]);

  return (
    <div className="space-y-5">
      <section className={panel}>
        <h2 className="text-lg">Puntr vs Superbru</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          From Superbru's public pages, checked {formatDate(RESEARCH_CHECKED)}. Edge per area: Puntr{" "}
          {tally.puntr}, Superbru {tally.superbru}, even {tally.even}.
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-muted-foreground">
              <tr className="border-b border-border">
                <th className="py-2 pr-3">Area</th>
                <th className="py-2 pr-3">Puntr</th>
                <th className="py-2 pr-3">Superbru</th>
                <th className="py-2">Edge</th>
              </tr>
            </thead>
            <tbody>
              {SUPERBRU_COMPARISON.map((row) => (
                <tr key={row.area} className="border-b border-border align-top last:border-0">
                  <th scope="row" className="py-2 pr-3 font-semibold">
                    {row.area}
                  </th>
                  <td className="py-2 pr-3">{row.puntr}</td>
                  <td className="py-2 pr-3">{row.superbru}</td>
                  <td className="py-2">
                    <span
                      className={`inline-flex border px-2 py-0.5 text-xs font-semibold ${EDGE_CLASS[row.edge]}`}
                    >
                      {EDGE_LABEL[row.edge]}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid gap-5 md:grid-cols-2">
        <section className={panel}>
          <h3 className="text-base font-semibold">Where Puntr is stronger</h3>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm">
            {PUNTR_STRENGTHS.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </section>
        <section className={panel}>
          <h3 className="text-base font-semibold">Where Superbru is stronger</h3>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm">
            {SUPERBRU_STRENGTHS.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </section>
      </div>

      <section className={panel}>
        <h3 className="text-base font-semibold">How Puntr can outperform Superbru</h3>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm">
          {OUTPERFORM_PLAYS.map((p) => (
            <li key={p.title}>
              <span className="font-semibold">{p.title}:</span> {p.detail}
            </li>
          ))}
        </ol>
      </section>

      <section className={panel}>
        <h2 className="text-lg">Rivals South African fans compare with Puntr</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Ranked by relevance. Puntr today: {PUNTR_SNAPSHOT.pricing} {PUNTR_SNAPSHOT.sports}{" "}
          {PUNTR_SNAPSHOT.prizes}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <label className="sr-only" htmlFor="rival-type">
            Type
          </label>
          <select
            id="rival-type"
            value={type}
            onChange={(e) => setType(e.target.value as RivalType | "all")}
            className="h-9 border border-border bg-card px-2 text-sm"
          >
            <option value="all">All types</option>
            {Object.entries(RIVAL_TYPE_LABEL).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
          <label className="sr-only" htmlFor="rival-search">
            Search rivals
          </label>
          <input
            id="rival-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search features, sports, prizes"
            className="h-9 min-w-[220px] flex-1 border border-border bg-card px-2 text-sm"
          />
        </div>
        <div className="mt-4 space-y-3">
          {rivals.length === 0 && (
            <p className="text-sm text-muted-foreground">No rival matches that filter.</p>
          )}
          {rivals.map((r) => (
            <details key={r.name} className="border border-border p-3">
              <summary className="cursor-pointer text-sm">
                <span className="font-semibold">
                  {r.rank}. {r.name}
                </span>{" "}
                <span className="text-muted-foreground">· {RIVAL_TYPE_LABEL[r.type]}</span>
                <span className="mt-1 block text-muted-foreground">{r.relevance}</span>
              </summary>
              <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-[150px_1fr]">
                <dt className="font-semibold">Features</dt>
                <dd>{r.features}</dd>
                <dt className="font-semibold">Pricing</dt>
                <dd>{r.pricing}</dd>
                <dt className="font-semibold">Sports</dt>
                <dd>{r.sports}</dd>
                <dt className="font-semibold">Prizes</dt>
                <dd>{r.prizes}</dd>
                <dt className="font-semibold">Recent changes</dt>
                <dd>{r.recentChanges}</dd>
                <dt className="font-semibold">Does that Puntr doesn't</dt>
                <dd>{r.doesThatPuntrDoesnt}</dd>
                <dt className="font-semibold">Sources</dt>
                <dd>
                  {r.sources.map((s, i) => (
                    <span key={s.url}>
                      {i > 0 && " · "}
                      <a
                        href={s.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary underline"
                      >
                        {s.label}
                      </a>
                    </span>
                  ))}{" "}
                  <span className="text-muted-foreground">(checked {formatDate(r.checked)})</span>
                </dd>
              </dl>
            </details>
          ))}
        </div>
        <h3 className="mt-5 text-sm font-semibold">Also watching</h3>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
          {WATCH_NOTES.map((n) => (
            <li key={n.name}>
              <span className="font-semibold">{n.name}:</span> {n.note}{" "}
              <a
                href={n.source.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary underline"
              >
                {n.source.label}
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
