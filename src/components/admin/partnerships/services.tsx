import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge, db, Field, field, label, panel, type PartnerData } from "./shared";

type Creative = {
  id: string;
  title: string;
  billing: string;
  status: string;
  quote_zar: number | null;
  delivery_date: string | null;
};
type Note = {
  id: string;
  kind: string;
  happened_on: string;
  summary: string;
  due_date: string | null;
  done: boolean;
};
type Member = { user_id: string; disabled_at: string | null; created_at: string };

const STATUSES = [
  "briefed",
  "in_production",
  "awaiting_approval",
  "approved",
  "delivered",
  "cancelled",
];
const KINDS = ["meeting", "communication", "planning", "review", "action_item", "note"];
const options = (values: string[]) =>
  values.map((v) => (
    <option key={v} value={v}>
      {label(v)}
    </option>
  ));

/** Creative requests, account notes and partner dashboard sign-ins for one operator. */
export function Services({ store }: { store: PartnerData }) {
  const { data, run } = store;
  const [partner, setPartner] = useState("");
  const [rows, setRows] = useState<{ creative: Creative[]; notes: Note[]; members: Member[] }>({
    creative: [],
    notes: [],
    members: [],
  });
  const load = useCallback(async () => {
    if (!partner) return;
    const [c, n, m] = await Promise.all([
      db
        .from("creative_requests")
        .select("*")
        .eq("partner_id", partner)
        .order("created_at", { ascending: false }),
      db
        .from("partner_interactions")
        .select("*")
        .eq("partner_id", partner)
        .order("happened_on", { ascending: false }),
      db.from("partner_users").select("*").eq("partner_id", partner),
    ]);
    setRows({
      creative: (c.data ?? []) as Creative[],
      notes: (n.data ?? []) as Note[],
      members: (m.data ?? []) as Member[],
    });
  }, [partner]);
  useEffect(() => {
    void load();
  }, [load]);

  async function submit(
    e: FormEvent<HTMLFormElement>,
    save: (v: (k: string) => string) => PromiseLike<{ error: { message: string } | null }>,
    done: string,
  ) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    if (
      await run(
        save((k) => String(f.get(k) ?? "").trim()),
        done,
      )
    ) {
      form.reset();
      await load();
    }
  }
  const write = async (
    action: PromiseLike<{ error: { message: string } | null }>,
    done: string,
  ) => {
    if (await run(action, done)) await load();
  };

  return (
    <div className="space-y-4">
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
            <h3 className="font-bold">Creative requests</h3>
            <form
              className="mt-3 grid gap-3 sm:grid-cols-2"
              onSubmit={(e) =>
                void submit(
                  e,
                  (v) =>
                    db.from("creative_requests").insert({
                      partner_id: partner,
                      campaign_id: v("campaign") || null,
                      title: v("title"),
                      brief: v("brief"),
                      formats: v("formats"),
                      billing: v("billing"),
                      quote_zar: v("quote") ? Number(v("quote")) : null,
                      delivery_date: v("delivery") || null,
                      usage_rights: v("rights"),
                    }),
                  "Request recorded",
                )
              }
            >
              <Field label="Title">
                <Input name="title" required minLength={3} />
              </Field>
              <Field label="Campaign">
                <select name="campaign" className={field}>
                  <option value="">None</option>
                  {data.campaigns
                    .filter((c) => c.partner_id === partner)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </Field>
              <Field label="Brief">
                <Textarea name="brief" rows={3} />
              </Field>
              <Field label="Dimensions and formats">
                <Textarea name="formats" rows={3} />
              </Field>
              <Field label="Billing">
                <select name="billing" className={field}>
                  <option value="included">Included deliverable</option>
                  <option value="chargeable">Chargeable extra</option>
                </select>
              </Field>
              <Field label="Quote (R)">
                <Input name="quote" type="number" min="0" step="0.01" />
              </Field>
              <Field label="Delivery date">
                <Input name="delivery" type="date" />
              </Field>
              <Field label="Usage rights and permitted distribution">
                <Input name="rights" />
              </Field>
              <div>
                <Button type="submit">Add request</Button>
              </div>
            </form>
            <ul className="mt-3 divide-y divide-border">
              {rows.creative.map((c) => (
                <li
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
                >
                  <span>
                    {c.title} <Badge>{label(c.billing)}</Badge>{" "}
                    {c.delivery_date ? `due ${c.delivery_date}` : ""}
                  </span>
                  <span className="flex flex-wrap gap-2">
                    {c.billing === "chargeable" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          void write(
                            db
                              .from("creative_requests")
                              .update({ quote_approved_on: new Date().toISOString().slice(0, 10) })
                              .eq("id", c.id),
                            "Written quote approval recorded",
                          )
                        }
                      >
                        Record quote approval
                      </Button>
                    )}
                    <select
                      aria-label={`Status of ${c.title}`}
                      className="h-9 border border-input bg-background px-2 text-sm"
                      value={c.status}
                      onChange={(e) =>
                        void write(
                          db
                            .from("creative_requests")
                            .update({ status: e.target.value })
                            .eq("id", c.id),
                          "Status saved",
                        )
                      }
                    >
                      {options(STATUSES)}
                    </select>
                  </span>
                </li>
              ))}
              {!rows.creative.length && (
                <li className="py-2 text-sm text-muted-foreground">No requests.</li>
              )}
            </ul>
          </section>
          <section className={panel}>
            <h3 className="font-bold">Account management</h3>
            <form
              className="mt-3 grid gap-3 sm:grid-cols-3"
              onSubmit={(e) =>
                void submit(
                  e,
                  (v) =>
                    db.from("partner_interactions").insert({
                      partner_id: partner,
                      kind: v("kind"),
                      happened_on: v("on") || new Date().toISOString().slice(0, 10),
                      due_date: v("due") || null,
                      summary: v("summary"),
                    }),
                  "Entry saved",
                )
              }
            >
              <Field label="Type">
                <select name="kind" className={field}>
                  {options(KINDS)}
                </select>
              </Field>
              <Field label="Date">
                <Input name="on" type="date" />
              </Field>
              <Field label="Due date (action items)">
                <Input name="due" type="date" />
              </Field>
              <Field label="Notes (business information only)" className="sm:col-span-3">
                <Textarea name="summary" rows={3} required minLength={3} />
              </Field>
              <div>
                <Button type="submit">Add entry</Button>
              </div>
            </form>
            <ul className="mt-3 divide-y divide-border">
              {rows.notes.map((n) => (
                <li key={n.id} className="py-2 text-sm">
                  <Badge>{label(n.kind)}</Badge> {n.happened_on}
                  {n.due_date ? ` · due ${n.due_date}` : ""}
                  <p className="whitespace-pre-wrap">{n.summary}</p>
                  {n.kind === "action_item" && (
                    <label className="flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={n.done}
                        onChange={(e) =>
                          void write(
                            db
                              .from("partner_interactions")
                              .update({ done: e.target.checked })
                              .eq("id", n.id),
                            "Saved",
                          )
                        }
                      />
                      Done
                    </label>
                  )}
                </li>
              ))}
            </ul>
          </section>
          <section className={panel}>
            <h3 className="font-bold">Partner dashboard sign-ins</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              The person registers a Puntr account and switches on two-step sign-in, then you link
              their email. The dashboard is at /partner.
            </p>
            <form
              className="mt-3 flex flex-wrap gap-2"
              onSubmit={(e) =>
                void submit(
                  e,
                  (v) =>
                    db.rpc("admin_link_partner_user", { p_partner: partner, p_email: v("email") }),
                  "Account linked",
                )
              }
            >
              <Input
                name="email"
                type="email"
                required
                placeholder="Work email"
                aria-label="Work email"
                className="max-w-xs"
              />
              <Button type="submit">Link account</Button>
            </form>
            <ul className="mt-3 divide-y divide-border">
              {rows.members.map((m) => (
                <li
                  key={m.user_id}
                  className="flex items-center justify-between gap-2 py-2 text-sm"
                >
                  <span>
                    {m.user_id.slice(0, 8)} · linked {m.created_at.slice(0, 10)}
                    {m.disabled_at ? " · disabled" : ""}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      void write(
                        db
                          .from("partner_users")
                          .update({ disabled_at: m.disabled_at ? null : new Date().toISOString() })
                          .eq("user_id", m.user_id),
                        "Access updated",
                      )
                    }
                  >
                    {m.disabled_at ? "Restore" : "Disable"}
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
