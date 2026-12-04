import { dueItems, johannesburgToday, pipelineCounts, revenueFor } from "@/lib/partners/report";
import { Badge, panel, rand, type PartnerData } from "./shared";

export function Dashboard({ store }: { store: PartnerData }) {
  const { data } = store;
  const today = johannesburgToday();
  const month = today.slice(0, 7);
  const counts = pipelineCounts(data.profiles);
  const revenue = revenueFor(data.revenue, month);
  const name = (id: string) => data.partners.find((p) => p.id === id)?.name ?? "Unknown operator";
  const due = dueItems(
    [
      ...data.profiles.flatMap((p) => [
        { label: name(p.partner_id), kind: "Follow-up", date: p.follow_up_date },
        { label: name(p.partner_id), kind: "Contract expiry", date: p.contract_end },
      ]),
      ...data.campaigns
        .filter((c) => !["completed", "archived"].includes(c.status))
        .flatMap((c) => [
          { label: c.name, kind: "Campaign end", date: c.ends_at?.slice(0, 10) ?? null },
          { label: c.name, kind: "Renewal reminder", date: c.renewal_reminder_date },
        ]),
    ],
    today,
  );
  const outstanding = data.reports.filter((r) => r.status === "draft");
  const cards: [string, string | number, string][] = [
    ["Prospects", counts.prospects, "In the pipeline, not yet active"],
    ["Active partners", counts.active, "Pipeline stage, not proof of payment"],
    ["Pending proposals", counts.pendingProposals, "Proposal, negotiation or agreement"],
    ["Partnership revenue", rand(revenue.partnership), "Received this month"],
    ["Campaign revenue", rand(revenue.campaign), "Received this month"],
    ["Affiliate revenue", rand(revenue.affiliate), "Received this month"],
    ["Invoiced, unpaid", rand(revenue.invoicedUnpaid), "This month, not counted as revenue"],
    ["Reports outstanding", outstanding.length, "Monthly drafts not yet sent"],
  ];
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {cards.map(([title, value, hint]) => (
          <div key={title} className="card-surface p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              {title}
            </p>
            <p className="mt-1 font-display text-2xl font-extrabold tabular-nums">{value}</p>
            <p className="text-[11px] text-muted-foreground">{hint}</p>
          </div>
        ))}
      </div>
      <p className="text-[11px] text-muted-foreground">
        Revenue comes only from verified records with an invoice or receipt reference (Campaigns
        tab). Proposed values are never counted.
      </p>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className={panel}>
          <h3 className="font-semibold">Follow-ups and renewals (next 60 days)</h3>
          <ul className="mt-2 divide-y divide-border text-sm">
            {due.map((d, i) => (
              <li key={i} className="flex items-center justify-between gap-2 py-2">
                <span className="min-w-0 truncate">
                  {d.label} <span className="text-muted-foreground">· {d.kind}</span>
                </span>
                <Badge tone={d.overdue ? "warn" : "muted"}>
                  {d.overdue ? "Overdue " : ""}
                  {d.date}
                </Badge>
              </li>
            ))}
            {!due.length && (
              <li className="py-2 text-muted-foreground">Nothing dated in the next 60 days.</li>
            )}
          </ul>
        </section>
        <section className={panel}>
          <h3 className="font-semibold">Outstanding reporting</h3>
          <ul className="mt-2 divide-y divide-border text-sm">
            {outstanding.map((r) => (
              <li key={r.id} className="flex justify-between gap-2 py-2">
                <span>{name(r.partner_id)}</span>
                <span className="text-muted-foreground">{r.month.slice(0, 7)}</span>
              </li>
            ))}
            {!outstanding.length && (
              <li className="py-2 text-muted-foreground">
                No drafts waiting. Drafts for live operators are created on the 1st of each month.
              </li>
            )}
          </ul>
        </section>
      </div>
    </div>
  );
}
