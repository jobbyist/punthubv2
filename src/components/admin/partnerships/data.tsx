import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { AUTH_STATUSES, DATA_CLASSES, PERMISSIONS } from "@/lib/partners/authorisation";
import { Badge, db, Field, field, label, panel, type PartnerData } from "./shared";

type Authorisation = {
  id: string;
  data_provider: string;
  data_source: string;
  data_categories: string[];
  permitted_fields: string[];
  status: string;
  effective_date: string | null;
  expiry_date: string | null;
  agreement_version: string;
};
type Batch = {
  id: string;
  provider: string;
  received_at: string;
  accepted: number;
  rejected: number;
  duplicates: number;
  excluded: number;
  quality: number | null;
};

/** Match-data authorisation register and contribution status. The database enforces every rule shown here. */
export function DataAuthorisations({ store }: { store: PartnerData }) {
  const { data, run } = store;
  const [partner, setPartner] = useState("");
  const [rows, setRows] = useState<Authorisation[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [key, setKey] = useState("");
  const load = useCallback(async () => {
    setKey("");
    if (!partner) return;
    const [a, b] = await Promise.all([
      db
        .from("data_authorizations")
        .select("*")
        .eq("partner_id", partner)
        .order("created_at", { ascending: false }),
      db.rpc("admin_data_batches", { p_partner: partner }),
    ]);
    setRows((a.data ?? []) as Authorisation[]);
    setBatches((b.data ?? []) as Batch[]);
  }, [partner]);
  useEffect(() => {
    void load();
  }, [load]);
  const documents = data.documents.filter(
    (d) => d.partner_id === partner && d.doc_type === "signed_contract",
  );

  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const v = (k: string) => String(f.get(k) ?? "").trim();
    const ok = await run(
      db.from("data_authorizations").insert({
        partner_id: partner,
        data_provider: v("provider"),
        data_source: v("source"),
        data_categories: f.getAll("classes"),
        permitted_fields: v("fields")
          .split(/[\s,]+/)
          .filter(Boolean),
        authorised_purposes: v("purposes"),
        rights_evidence: v("evidence"),
        ...Object.fromEntries(PERMISSIONS.map(([k]) => [k, f.has(k)])),
        redistribution_restrictions: v("redistribution"),
        territory: v("territory"),
        retention_days: v("retention") ? Number(v("retention")) : null,
        effective_date: v("effective") || null,
        expiry_date: v("expiry") || null,
        agreement_document_id: v("document") || null,
        agreement_version: v("version"),
        status: v("status"),
      }),
      "Authorisation recorded",
    );
    if (ok) {
      form.reset();
      await load();
    }
  }

  async function setStatus(a: Authorisation, status: string) {
    let reason = "";
    if (status === "revoked") {
      reason = window.prompt("Reason for revocation. This cannot be undone.")?.trim() ?? "";
      if (!reason) return;
    }
    const update = { status, ...(reason ? { revocation_reason: reason } : {}) };
    if (await run(db.from("data_authorizations").update(update).eq("id", a.id), "Status saved"))
      await load();
  }

  async function issue(id: string) {
    const { data: value, error } = await db.rpc("admin_issue_ingest_key", { p_authorization: id });
    if (error) return void toast.error(error.message);
    setKey(String(value));
  }

  async function purge(id: string) {
    if (!window.confirm("Permanently delete the quarantined records for this authorisation?"))
      return;
    const { data: n, error } = await db.rpc("admin_purge_partner_data", { p_authorization: id });
    if (error) return void toast.error(error.message);
    toast.success(`${n} records deleted.`);
    await load();
  }

  return (
    <div className="space-y-4">
      <p className="border-l-4 border-primary p-3 text-sm">
        No data is accepted without a signed agreement on file and status Active integration.
        Contributed data stays in quarantine: it does not change fixtures, results or PFIE learning
        data.
      </p>
      <Field label="Operator">
        <select className={field} value={partner} onChange={(e) => setPartner(e.target.value)}>
          <option value="">Choose an operator</option>
          {data.partners.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </Field>
      {partner && (
        <>
          <section className={panel}>
            <h3 className="font-bold">Authorisation register</h3>
            <ul className="mt-2 divide-y divide-border">
              {rows.map((a) => (
                <li key={a.id} className="space-y-2 py-3 text-sm">
                  <p>
                    <strong>{a.data_provider}</strong> · {a.data_source}{" "}
                    <Badge>{label(a.status)}</Badge>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {a.data_categories.join(", ") || "no classes"} · fields:{" "}
                    {a.permitted_fields.join(", ") || "none"} · {a.effective_date ?? "no start"} to{" "}
                    {a.expiry_date ?? "open"} · agreement {a.agreement_version || "not recorded"}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <select
                      aria-label={`Status of ${a.data_source}`}
                      className="h-9 border border-input bg-background px-2"
                      value={a.status}
                      disabled={a.status === "revoked"}
                      onChange={(e) => void setStatus(a, e.target.value)}
                    >
                      {AUTH_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {label(s)}
                        </option>
                      ))}
                    </select>
                    {["authorized", "active_integration"].includes(a.status) && (
                      <Button size="sm" variant="outline" onClick={() => void issue(a.id)}>
                        Issue new ingestion key
                      </Button>
                    )}
                    {["revoked", "expired"].includes(a.status) && (
                      <Button size="sm" variant="destructive" onClick={() => void purge(a.id)}>
                        Delete quarantined data
                      </Button>
                    )}
                  </div>
                </li>
              ))}
              {!rows.length && (
                <li className="py-2 text-sm text-muted-foreground">Not requested.</li>
              )}
            </ul>
            {key && (
              <p role="status" className="mt-2 break-all border border-primary p-3 text-sm">
                Copy this key now. It is shown once: <code>{key}</code>
              </p>
            )}
          </section>
          <section className={panel}>
            <h3 className="font-bold">Record an authorisation</h3>
            <form onSubmit={(e) => void add(e)} className="mt-3 grid gap-3 sm:grid-cols-2">
              <Field label="Data provider">
                <Input name="provider" required />
              </Field>
              <Field label="Original data source">
                <Input name="source" required />
              </Field>
              <fieldset className="text-sm sm:col-span-2">
                <legend className="text-xs font-medium text-muted-foreground">Data classes</legend>
                {DATA_CLASSES.map(([v, t]) => (
                  <label key={v} className="mr-4 inline-flex items-center gap-2">
                    <input type="checkbox" name="classes" value={v} /> {t}
                  </label>
                ))}
              </fieldset>
              <Field label="Permitted fields (comma separated)" className="sm:col-span-2">
                <Input name="fields" placeholder="home, away, home_score, away_score" />
              </Field>
              <fieldset className="grid gap-1 text-sm sm:col-span-2 sm:grid-cols-2">
                <legend className="text-xs font-medium text-muted-foreground">
                  Permissions expressly granted in the signed agreement
                </legend>
                {PERMISSIONS.map(([k, t]) => (
                  <label key={k} className="flex items-center gap-2">
                    <input type="checkbox" name={k} /> {t}
                  </label>
                ))}
              </fieldset>
              <Field label="Authorised purposes">
                <Textarea name="purposes" rows={3} />
              </Field>
              <Field label="Evidence of ownership or licensing rights">
                <Textarea name="evidence" rows={3} />
              </Field>
              <Field label="Redistribution restrictions">
                <Input name="redistribution" />
              </Field>
              <Field label="Territory">
                <Input name="territory" />
              </Field>
              <Field label="Raw data retention (days)">
                <Input name="retention" type="number" min="1" max="3650" />
              </Field>
              <Field label="Status">
                <select name="status" className={field}>
                  {AUTH_STATUSES.filter((s) => s !== "revoked").map((s) => (
                    <option key={s} value={s}>
                      {label(s)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Effective date">
                <Input name="effective" type="date" />
              </Field>
              <Field label="Expiry date">
                <Input name="expiry" type="date" />
              </Field>
              <Field label="Signed agreement (upload under Documents as Signed contract)">
                <select name="document" className={field}>
                  <option value="">None</option>
                  {documents.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title} v{d.version}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Agreement and authorisation version">
                <Input name="version" />
              </Field>
              <div>
                <Button type="submit">Record authorisation</Button>
              </div>
            </form>
          </section>
          <section className={panel}>
            <h3 className="font-bold">Contribution status</h3>
            <ul className="mt-2 divide-y divide-border text-sm">
              {batches.map((b) => (
                <li key={b.id} className="py-2">
                  {b.received_at.slice(0, 16).replace("T", " ")} UTC · {b.provider} · {b.accepted}{" "}
                  accepted, {b.rejected} rejected, {b.duplicates} duplicates, {b.excluded} excluded
                  · quality {b.quality ?? "n/a"}
                </li>
              ))}
              {!batches.length && <li className="py-2 text-muted-foreground">No data received.</li>}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
