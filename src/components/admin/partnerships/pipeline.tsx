import { useState } from "react";
import type { FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { isOffshorePartner } from "@/lib/offshore";
import { STAGES, type Profile } from "@/lib/partners/report";
import { Badge, db, Field, field, label, panel, type Partner, type PartnerData } from "./shared";

const TIERS = [
  ["none", "None"],
  ["standard", "Standard Operator"],
  ["featured", "Featured Operator"],
  ["sponsored", "Sponsored Partner"],
  ["strategic_data", "Strategic Data Partner (needs an authorisation)"],
] as const;
const LICENCE = ["not_checked", "requested", "under_review", "not_accepted"];
const AGREEMENT = ["none", "drafting", "sent", "signed", "expired", "terminated"];

function licence(p: Partner, profile?: Profile) {
  if (p.licence_checked_at)
    return {
      text: isOffshorePartner(p.slug)
        ? "Checked · offshore licence"
        : `Verified ${p.licence_checked_at.slice(0, 10)}`,
      tone: isOffshorePartner(p.slug) ? ("warn" as const) : ("good" as const),
    };
  return {
    text: `Licence: ${label(profile?.licence_progress ?? "not_checked")}`,
    tone: "warn" as const,
  };
}

export function Pipeline({ store }: { store: PartnerData }) {
  const { data, run } = store;
  const [stage, setStage] = useState("all");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [newName, setNewName] = useState("");
  const profileOf = (id: string) => data.profiles.find((p) => p.partner_id === id);
  const rows = data.partners.filter((p) => {
    const s = profileOf(p.id)?.stage;
    return (
      (stage === "all" || (stage === "untracked" ? !s : s === stage)) &&
      p.name.toLowerCase().includes(query.toLowerCase())
    );
  });

  async function addProspect(e: FormEvent) {
    e.preventDefault();
    const name = newName.trim();
    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    if (!slug) return;
    const { data: row, error } = await db
      .from("affiliate_partners")
      .insert({ name, slug, category: "bookmaker", status: "applied" })
      .select("id")
      .single();
    if (error) return void run(Promise.resolve({ error }), "");
    if (await run(db.from("partnership_profiles").insert({ partner_id: row.id }), "Prospect added"))
      setNewName("");
  }

  return (
    <div className="space-y-4">
      <section className={panel}>
        <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Pipeline stage">
          {[["all", "All"], ...STAGES, ["untracked", "Not in pipeline"]].map(([key, text]) => {
            const n =
              key === "all"
                ? data.partners.length
                : key === "untracked"
                  ? data.partners.filter((p) => !profileOf(p.id)).length
                  : data.profiles.filter((p) => p.stage === key).length;
            return (
              <button
                key={key}
                type="button"
                aria-pressed={stage === key}
                onClick={() => setStage(key as string)}
                className={`shrink-0 border px-2.5 py-1.5 text-xs font-semibold ${stage === key ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}
              >
                {text} <span className="tabular-nums">{n}</span>
              </button>
            );
          })}
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search operators"
            aria-label="Search operators"
          />
          <form onSubmit={(e) => void addProspect(e)} className="flex gap-2">
            <Input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="New operator name"
              aria-label="New operator name"
            />
            <Button type="submit" disabled={!newName.trim()}>
              Add
            </Button>
          </form>
        </div>
        <p className="mt-2 text-[11px] text-muted-foreground">
          New operators also appear in Admin → Affiliates with status Applied. Nothing goes live
          from this screen.
        </p>
      </section>
      <ul className="space-y-2">
        {rows.map((p) => {
          const profile = profileOf(p.id);
          const check = licence(p, profile);
          return (
            <li key={p.id} className="card-surface">
              <button
                type="button"
                aria-expanded={open === p.id}
                onClick={() => setOpen(open === p.id ? null : p.id)}
                className="flex w-full flex-wrap items-center justify-between gap-2 p-3 text-left"
              >
                <span className="min-w-0">
                  <span className="block font-bold">{p.name}</span>
                  <span className="block text-xs text-muted-foreground">
                    {p.contact_name ?? "No contact recorded"}
                    {profile?.next_action ? ` · Next: ${profile.next_action}` : ""}
                  </span>
                </span>
                <span className="flex flex-wrap gap-1">
                  <Badge tone={profile?.stage === "active_partner" ? "good" : "muted"}>
                    {profile ? STAGES.find((s) => s[0] === profile.stage)?.[1] : "Not in pipeline"}
                  </Badge>
                  <Badge tone={check.tone}>{check.text}</Badge>
                  {profile?.follow_up_date && <Badge>Follow up {profile.follow_up_date}</Badge>}
                </span>
              </button>
              {open === p.id && <Editor key={p.id} partner={p} profile={profile} store={store} />}
            </li>
          );
        })}
        {!rows.length && (
          <li className={`${panel} text-sm text-muted-foreground`}>No operators match.</li>
        )}
      </ul>
    </div>
  );
}

function Editor({
  partner,
  profile,
  store,
}: {
  partner: Partner;
  profile: Profile | undefined;
  store: PartnerData;
}) {
  const { data, run } = store;
  const [busy, setBusy] = useState(false);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const text = (k: string) => String(f.get(k) ?? "").trim();
    const list = (k: string) =>
      text(k)
        .split("\n")
        .map((x) => x.trim())
        .filter(Boolean);
    const campaignRunning = data.campaigns.some(
      (c) => c.partner_id === partner.id && c.status === "active",
    );
    setBusy(true);
    const ok = await run(
      db
        .from("affiliate_partners")
        .update({
          contact_name: text("contact_name") || null,
          contact_email: text("contact_email") || null,
          notes: text("notes") || null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", partner.id),
      campaignRunning ? "Contact saved (campaign active)" : "Contact saved",
    );
    if (ok) {
      await run(
        db.from("partnership_profiles").upsert({
          partner_id: partner.id,
          stage: text("stage"),
          tier: text("tier"),
          portal_analytics: f.has("portal_analytics"),
          portal_reports: f.has("portal_reports"),
          portal_intelligence: f.has("portal_intelligence"),
          licence_progress: text("licence_progress"),
          agreement_status: text("agreement_status"),
          contact_position: text("contact_position"),
          objectives: list("objectives"),
          interests: list("interests"),
          contract_start: text("contract_start") || null,
          contract_end: text("contract_end") || null,
          next_action: text("next_action"),
          follow_up_date: text("follow_up_date") || null,
          account_manager: text("account_manager") || null,
          proposed_value_zar: text("proposed_value_zar")
            ? Number(text("proposed_value_zar"))
            : null,
          updated_at: new Date().toISOString(),
        }),
        "Partnership saved",
      );
    }
    setBusy(false);
  }
  const select = (name: string, value: string, options: readonly (readonly [string, string])[]) => (
    <select name={name} defaultValue={value} className={field}>
      {options.map(([v, t]) => (
        <option key={v} value={v}>
          {t}
        </option>
      ))}
    </select>
  );
  const plain = (values: string[]) => values.map((v) => [v, label(v)] as const);
  const campaigns = data.campaigns.filter((c) => c.partner_id === partner.id);
  return (
    <form
      onSubmit={(e) => void save(e)}
      className="grid gap-3 border-t border-border p-3 sm:grid-cols-2 lg:grid-cols-3"
    >
      <Field label="Primary contact">
        <Input name="contact_name" defaultValue={partner.contact_name ?? ""} />
      </Field>
      <Field label="Position">
        <Input name="contact_position" defaultValue={profile?.contact_position ?? ""} />
      </Field>
      <Field label="Contact email">
        <Input
          name="contact_email"
          type="email"
          defaultValue={partner.contact_email ?? ""}
          placeholder="Not recorded"
        />
      </Field>
      <Field label="Pipeline stage">{select("stage", profile?.stage ?? "prospect", STAGES)}</Field>
      <Field label="Tier">{select("tier", profile?.tier ?? "none", TIERS)}</Field>
      <Field label="Commercial agreement">
        {select("agreement_status", profile?.agreement_status ?? "none", plain(AGREEMENT))}
      </Field>
      <Field label="Licence check progress">
        {select("licence_progress", profile?.licence_progress ?? "not_checked", plain(LICENCE))}
      </Field>
      <Field label="Account manager">
        {select("account_manager", profile?.account_manager ?? "", [
          ["", "Unassigned"],
          ...data.admins.map((a) => [a.id, a.username ?? "Admin"] as const),
        ])}
      </Field>
      <Field label="Follow-up date">
        <Input name="follow_up_date" type="date" defaultValue={profile?.follow_up_date ?? ""} />
      </Field>
      <Field label="Contract start">
        <Input name="contract_start" type="date" defaultValue={profile?.contract_start ?? ""} />
      </Field>
      <Field label="Contract expiry">
        <Input name="contract_end" type="date" defaultValue={profile?.contract_end ?? ""} />
      </Field>
      <Field label="Proposed value (R, not revenue)">
        <Input
          name="proposed_value_zar"
          type="number"
          min="0"
          step="0.01"
          defaultValue={profile?.proposed_value_zar ?? ""}
        />
      </Field>
      <Field label="Next action" className="sm:col-span-2 lg:col-span-3">
        <Input name="next_action" defaultValue={profile?.next_action ?? ""} maxLength={500} />
      </Field>
      <Field label="Objectives (one per line)">
        <Textarea name="objectives" rows={4} defaultValue={profile?.objectives.join("\n") ?? ""} />
      </Field>
      <Field label="Interested in (one per line)">
        <Textarea name="interests" rows={4} defaultValue={profile?.interests.join("\n") ?? ""} />
      </Field>
      <Field label="Internal notes">
        <Textarea name="notes" rows={4} defaultValue={partner.notes ?? ""} />
      </Field>
      <fieldset className="flex flex-wrap gap-4 text-sm sm:col-span-2 lg:col-span-3">
        <legend className="mb-1 text-xs font-medium text-muted-foreground">
          Partner dashboard access (Sponsored Partner and above, signed agreement, within dates)
        </legend>
        {(
          [
            ["portal_analytics", "Analytics", profile?.portal_analytics ?? true],
            ["portal_reports", "Reports", profile?.portal_reports ?? true],
            [
              "portal_intelligence",
              "Sports intelligence (only after distribution rights are cleared)",
              profile?.portal_intelligence ?? false,
            ],
          ] as const
        ).map(([name, text, on]) => (
          <label key={name} className="flex items-center gap-2">
            <input type="checkbox" name={name} defaultChecked={on} /> {text}
          </label>
        ))}
      </fieldset>
      <p className="text-xs text-muted-foreground sm:col-span-2 lg:col-span-3">
        Campaigns:{" "}
        {campaigns.length ? campaigns.map((c) => `${c.name} (${c.status})`).join(", ") : "none"}.
        Registry status: {partner.status}. A licence is marked verified only when the check is
        recorded in Admin → Affiliates.
      </p>
      <div className="sm:col-span-2 lg:col-span-3">
        <Button type="submit" disabled={busy}>
          Save partnership
        </Button>
      </div>
    </form>
  );
}
