import type { SupabaseClient } from "@supabase/supabase-js";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { ambassadorEmail } from "@/lib/ambassadors/messages";
import {
  onboardingStatus,
  onboardingSteps,
  toCsv,
  type StatusInput,
} from "@/lib/ambassadors/status";

const db = supabase as unknown as SupabaseClient;
const panel = "card-surface rounded-2xl p-4 sm:p-5";
const field = "h-9 border border-input bg-background px-2 text-sm";

type Ambassador = StatusInput & {
  id: string;
  full_name: string;
  status_reason: string | null;
  payout_threshold_zar: number;
  is_demo: boolean;
};
type Commission = {
  id: string;
  ambassador_id: string;
  commission_type: string;
  commission_amount: number;
  status: string;
  flagged: boolean;
  flag_reason: string | null;
  created_at: string;
};
type Message = {
  id: string;
  ambassador_id: string;
  event: string;
  email_status: string;
  attempts: number;
  last_error: string | null;
  created_at: string;
};
type Audit = {
  id: number;
  ambassador_id: string | null;
  action: string;
  detail: unknown;
  created_at: string;
};
type Asset = { id: string; name: string; ambassador_visible: boolean };
type Programme = {
  ambassador_attribution_days?: string;
  ambassador_payout_schedule?: string;
  ambassador_emails_enabled?: string;
};

const RESULTS: Record<string, string> = {
  steps_missing: "Link the account and set codes and trial dates first.",
  reason_required: "A reason is required.",
  not_applicable: "That action does not apply to the current status.",
  member_not_found: "No member has that username.",
  already_linked: "That member is already linked to another ambassador.",
  below_minimum: "The approved total is below the payout minimum.",
  nothing_to_pay: "There is nothing approved to pay.",
  duplicate_reference: "That payout reference is already recorded.",
  reference_required: "Enter the payment reference.",
  invalid_amount: "Enter a non-zero amount.",
  recruiter_not_found: "No other ambassador has that username.",
  recruit_recorded: "The recruiting commission for this ambassador is already recorded.",
  already_started: "The Festive League campaign has already started for this ambassador.",
  invalid_dates: "Check the dates.",
  invalid_code: "Enter a voucher code of 4 to 64 characters.",
  already_sent: "This ambassador's voucher has already been sent.",
  demo: "The demo ambassador is never paid.",
  already_queued_or_not_eligible: "The welcome is already queued, or this record is not eligible.",
};

function download(name: string, rows: Record<string, unknown>[]) {
  if (!rows.length) return void toast.error("Nothing to export.");
  const url = URL.createObjectURL(new Blob([toCsv(rows)], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function AmbassadorAdmin({ onChange }: { onChange: () => void }) {
  const [ambassadors, setAmbassadors] = useState<Ambassador[]>([]);
  const [commissions, setCommissions] = useState<Commission[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [audit, setAudit] = useState<Audit[]>([]);
  const [payouts, setPayouts] = useState<Record<string, unknown>[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [programme, setProgramme] = useState<Programme>({});
  const [failed, setFailed] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const results = await Promise.all([
      db.from("marketing_ambassadors").select("*").order("full_name"),
      db
        .from("marketing_ambassador_commissions")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(1000),
      db
        .from("ambassador_messages")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50),
      db.from("ambassador_audit_log").select("*").order("id", { ascending: false }).limit(200),
      db
        .from("ambassador_payouts")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(1000),
      db
        .from("marketing_assets")
        .select("id,name,ambassador_visible")
        .order("created_at", { ascending: false })
        .limit(100),
      db.rpc("admin_ambassador_programme"),
    ]);
    const error = results.find((r) => r.error)?.error;
    setFailed(error ? error.message : "");
    const [a, c, m, l, p, s, g] = results;
    setAmbassadors((a.data ?? []) as Ambassador[]);
    setCommissions((c.data ?? []) as Commission[]);
    setMessages((m.data ?? []) as Message[]);
    setAudit((l.data ?? []) as Audit[]);
    setPayouts((p.data ?? []) as Record<string, unknown>[]);
    setAssets((s.data ?? []) as Asset[]);
    setProgramme((g.data ?? {}) as Programme);
  }, []);
  useEffect(() => void load(), [load]);

  async function run(
    job: PromiseLike<{ data?: unknown; error: { message: string } | null }>,
    done: string,
  ) {
    setBusy(true);
    const { data, error } = await job;
    setBusy(false);
    if (error) return void toast.error(error.message);
    if (typeof data === "string" && data !== "ok" && data !== "queued")
      return void toast.error(RESULTS[data] ?? data);
    toast.success(done);
    await load();
    onChange();
  }

  const name = (id: string | null) =>
    ambassadors.find((a) => a.id === id)?.full_name ?? "Programme";
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Johannesburg" });
  const ask = (label: string) => window.prompt(label)?.trim() || null;
  const state = (id: string, action: string, needsReason: boolean, done: string) => {
    const reason = needsReason ? ask("Reason (required)") : null;
    if (needsReason && !reason) return;
    void run(
      db.rpc("admin_set_ambassador_state", { p_id: id, p_action: action, p_reason: reason }),
      done,
    );
  };
  const sample = ambassadorEmail({
    event: "welcome",
    name: "Sample Ambassador",
    data: {},
    referralCode: "SAMPLE",
    discountCode: "SAMPLE25",
    trialStart: "2026-12-07",
    trialEnd: "2027-01-05",
  });

  return (
    <div className="space-y-4">
      {failed && (
        <p role="alert" className="border border-destructive p-3 text-sm">
          Ambassador controls could not load: {failed}
        </p>
      )}
      <section className={panel}>
        <h3 className="font-semibold">Programme settings</h3>
        <form
          key={JSON.stringify(programme)}
          className="mt-3 grid gap-3 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            const emails = form.get("emails") === "on";
            if (
              emails &&
              programme.ambassador_emails_enabled !== "true" &&
              !window.confirm("Switch on ambassador emails? Queued welcome messages will be sent.")
            )
              return;
            void run(
              db.rpc("admin_set_ambassador_programme", {
                p_days: Number(form.get("days")),
                p_schedule: String(form.get("schedule") ?? ""),
                p_emails: emails,
              }),
              "Programme settings saved",
            );
          }}
        >
          <label className="text-xs">
            Attribution window (days)
            <Input
              name="days"
              type="number"
              min={1}
              max={365}
              defaultValue={programme.ambassador_attribution_days ?? "30"}
            />
          </label>
          <label className="text-xs">
            Payout schedule shown to ambassadors (leave empty until confirmed)
            <Input
              name="schedule"
              maxLength={200}
              defaultValue={programme.ambassador_payout_schedule ?? ""}
            />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              name="emails"
              type="checkbox"
              defaultChecked={programme.ambassador_emails_enabled === "true"}
            />
            Send ambassador emails
          </label>
          <Button disabled={busy}>Save settings</Button>
        </form>
        {sample && (
          <details className="mt-3">
            <summary className="cursor-pointer text-sm font-semibold">
              Preview the welcome email (sample data)
            </summary>
            <iframe
              title="Welcome email preview"
              sandbox=""
              srcDoc={sample.html}
              className="mt-2 h-[560px] w-full border border-border bg-white"
            />
          </details>
        )}
      </section>

      <section className={panel}>
        <h3 className="font-semibold">Onboarding and payouts</h3>
        <div className="mt-3 space-y-3">
          {ambassadors.map((a) => {
            const steps = onboardingSteps(a);
            const mine = commissions.filter((c) => c.ambassador_id === a.id);
            const due = mine
              .filter((c) => c.status === "approved" && !c.flagged)
              .reduce((s, c) => s + Number(c.commission_amount), 0);
            return (
              <div key={a.id} className="space-y-2 border border-border p-3 text-sm">
                <p className="font-semibold">
                  {a.full_name} · {onboardingStatus(a, today)}
                  {a.is_demo ? " · Demo" : ""}
                </p>
                {a.status_reason && <p className="text-xs">Reason: {a.status_reason}</p>}
                <p className="text-xs text-muted-foreground">
                  Onboarding {steps.filter(([, ok]) => ok).length}/{steps.length}:{" "}
                  {steps.map(([label, ok]) => `${ok ? "✓" : "○"} ${label}`).join(" · ")}
                </p>
                <p className="text-xs tabular-nums">
                  Approved and unpaid: R{due.toFixed(2)} · Minimum R
                  {Number(a.payout_threshold_zar).toFixed(2)}
                </p>
                <div className="flex flex-wrap gap-2">
                  {(a.status === "prospect" || a.status === "declined") && (
                    <Button
                      size="sm"
                      disabled={busy}
                      onClick={() =>
                        window.confirm(`Approve ${a.full_name}?`) &&
                        state(a.id, "approve", false, "Approved")
                      }
                    >
                      Approve
                    </Button>
                  )}
                  {["invited", "trial", "active"].includes(a.status) && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => state(a.id, "suspend", true, "Suspended")}
                    >
                      Suspend
                    </Button>
                  )}
                  {a.status === "paused" && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => state(a.id, "reinstate", false, "Reinstated")}
                    >
                      Reinstate
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() =>
                      state(
                        a.id,
                        a.under_review ? "review_off" : "review_on",
                        !a.under_review,
                        "Review status saved",
                      )
                    }
                  >
                    {a.under_review ? "End review" : "Put under review"}
                  </Button>
                  {!a.user_id && !a.is_demo && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => {
                        const u = ask("Puntr username of the ambassador");
                        if (
                          u &&
                          window.confirm(
                            `Link @${u.replace(/^@/, "")} to ${a.full_name}? They will see this ambassador's figures.`,
                          )
                        )
                          void run(
                            db.rpc("admin_link_ambassador", { p_id: a.id, p_username: u }),
                            "Account linked",
                          );
                      }}
                    >
                      Link account
                    </Button>
                  )}
                  {!a.onboarding_completed_at && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() =>
                        state(a.id, "complete_onboarding", false, "Onboarding confirmed")
                      }
                    >
                      Confirm onboarding
                    </Button>
                  )}
                  <label className="text-xs">
                    Trial end{" "}
                    <input
                      type="date"
                      className={field}
                      defaultValue={a.trial_ends_at ?? ""}
                      key={a.trial_ends_at}
                      onBlur={(e) => {
                        const v = e.target.value;
                        if (v && v !== a.trial_ends_at)
                          void run(
                            db
                              .from("marketing_ambassadors")
                              .update({ trial_ends_at: v })
                              .eq("id", a.id),
                            "Trial end saved",
                          );
                      }}
                    />
                  </label>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy || a.is_demo}
                    onClick={() =>
                      void run(
                        db.rpc("admin_send_ambassador_welcome", { p_id: a.id }),
                        "Welcome queued",
                      )
                    }
                  >
                    Queue welcome
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy || a.is_demo || !a.user_id}
                    onClick={() => {
                      const to = new Date(Date.now() + 29 * 86_400_000).toLocaleDateString(
                        "en-CA",
                        {
                          timeZone: "Africa/Johannesburg",
                        },
                      );
                      const value = ask(
                        "Joining voucher in the email: its value in rand, 0 to mention it without an amount, or none",
                      );
                      if (value === null || !/^(\d{1,4}|none)$/i.test(value)) return;
                      if (
                        window.confirm(
                          `Start the Festive League campaign for ${a.full_name}, ${today} to ${to}? This sets the targets, extends the trial and emails the brief.`,
                        )
                      )
                        void run(
                          db.rpc("admin_start_ambassador_festive", {
                            p_id: a.id,
                            p_from: today,
                            p_to: to,
                            p_voucher: /^none$/i.test(value) ? null : Number(value),
                          }),
                          "Campaign started and brief queued",
                        );
                    }}
                  >
                    Start Festive campaign
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy || a.is_demo}
                    onClick={() => {
                      const u = ask("Puntr username of the ambassador who introduced them");
                      if (u)
                        void run(
                          db.rpc("admin_set_ambassador_recruiter", { p_id: a.id, p_username: u }),
                          "Recruiter saved",
                        );
                    }}
                  >
                    Set recruiter
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy || a.is_demo}
                    onClick={() => {
                      const code = ask(
                        "OTT voucher code. It is emailed once the ambassador joins the Festive League.",
                      );
                      const value = code && ask("Voucher value in rand");
                      if (code && value)
                        void run(
                          db.rpc("admin_set_ambassador_voucher", {
                            p_id: a.id,
                            p_code: code,
                            p_value: Number(value),
                            p_retailer: "ott",
                          }),
                          "Voucher saved",
                        );
                    }}
                  >
                    Save joining voucher
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy || a.is_demo}
                    onClick={() => {
                      const amount = ask("Adjustment amount in rand (negative to deduct)");
                      const reason = amount && ask("Reason (required)");
                      if (amount && reason)
                        void run(
                          db.rpc("admin_add_ambassador_adjustment", {
                            p_id: a.id,
                            p_amount: Number(amount.replace(",", ".")),
                            p_reason: reason,
                          }),
                          "Adjustment added as pending",
                        );
                    }}
                  >
                    Add adjustment
                  </Button>
                  <Button
                    size="sm"
                    disabled={busy || a.is_demo || due <= 0}
                    onClick={() => {
                      const reference = ask(
                        `Reference of the payment you made for R${due.toFixed(2)}`,
                      );
                      if (!reference) return;
                      const below = due < Number(a.payout_threshold_zar);
                      if (
                        below &&
                        !window.confirm("This is below the payout minimum. Record it anyway?")
                      )
                        return;
                      void run(
                        db.rpc("admin_record_ambassador_payout", {
                          p_id: a.id,
                          p_reference: reference,
                          p_allow_below: below,
                        }),
                        "Payout recorded",
                      );
                    }}
                  >
                    Record payout
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Recording a payout does not move money. Pay the ambassador first, then record the
          reference.
        </p>
      </section>

      <section className={panel}>
        <h3 className="font-semibold">Commission checks</h3>
        <ul className="mt-2 divide-y divide-border text-sm">
          {commissions
            .filter((c) => c.status === "pending" || c.flagged)
            .slice(0, 50)
            .map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>
                  {name(c.ambassador_id)} · {c.commission_type.replaceAll("_", " ")} · R
                  {Number(c.commission_amount).toFixed(2)} · {c.status}
                  {c.flagged && <strong className="block text-xs">Flagged: {c.flag_reason}</strong>}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => {
                    const reason = c.flagged ? "" : ask("Why is this suspicious?");
                    if (!c.flagged && !reason) return;
                    void run(
                      db
                        .from("marketing_ambassador_commissions")
                        .update({ flagged: !c.flagged, flag_reason: reason || null })
                        .eq("id", c.id),
                      c.flagged ? "Flag cleared" : "Commission flagged",
                    );
                  }}
                >
                  {c.flagged ? "Clear flag" : "Flag"}
                </Button>
              </li>
            ))}
          {!commissions.some((c) => c.status === "pending" || c.flagged) && (
            <li className="py-2">Nothing pending or flagged.</li>
          )}
        </ul>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              download(
                "ambassadors.csv",
                ambassadors.map((a) => ({
                  name: a.full_name,
                  status: a.status,
                  onboarding: onboardingStatus(a, today),
                  referral_code: a.referral_code,
                  discount_code: a.discount_code,
                  trial_start: a.trial_started_at,
                  trial_end: a.trial_ends_at,
                })),
              )
            }
          >
            Export ambassadors
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              download(
                "ambassador-commissions.csv",
                commissions.map((c) => ({
                  ambassador: name(c.ambassador_id),
                  type: c.commission_type,
                  amount_zar: Number(c.commission_amount),
                  status: c.status,
                  flagged: c.flagged,
                  created: c.created_at,
                })),
              )
            }
          >
            Export commissions
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              download(
                "ambassador-payouts.csv",
                payouts.map((p) => ({
                  ambassador: name(String(p["ambassador_id"])),
                  amount_zar: Number(p["amount"]),
                  reference: String(p["reference"]),
                  commissions: Number(p["commission_count"]),
                  recorded: String(p["created_at"]),
                })),
              )
            }
          >
            Export payouts
          </Button>
        </div>
      </section>

      <section className={panel}>
        <h3 className="font-semibold">Campaign materials for ambassadors</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Upload or replace files in the Asset library tab, then share them here. Shared files are
          visible to all eligible ambassadors.
        </p>
        <ul className="mt-2 divide-y divide-border text-sm">
          {assets.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span>{a.name}</span>
              <Button
                size="sm"
                variant={a.ambassador_visible ? "secondary" : "outline"}
                disabled={busy}
                onClick={() => {
                  if (
                    !a.ambassador_visible &&
                    !window.confirm(`Share "${a.name}" with ambassadors?`)
                  )
                    return;
                  void run(
                    db
                      .from("marketing_assets")
                      .update({ ambassador_visible: !a.ambassador_visible })
                      .eq("id", a.id),
                    "Sharing saved",
                  );
                }}
              >
                {a.ambassador_visible ? "Shared · stop sharing" : "Share"}
              </Button>
            </li>
          ))}
          {!assets.length && <li className="py-2">No assets uploaded yet.</li>}
        </ul>
      </section>

      <section className={panel}>
        <h3 className="font-semibold">Onboarding messages</h3>
        <ul className="mt-2 divide-y divide-border text-sm">
          {messages.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span>
                {name(m.ambassador_id)} · {m.event.replaceAll("_", " ")} · email{" "}
                {m.email_status === "pending" && programme.ambassador_emails_enabled !== "true"
                  ? "held (emails off)"
                  : m.email_status}
                {m.last_error && (
                  <span className="block break-all text-xs text-muted-foreground">
                    {m.last_error}
                  </span>
                )}
              </span>
              {(m.email_status === "failed" || m.email_status === "skipped") && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() =>
                    void run(
                      db.rpc("admin_retry_ambassador_message", { p_message: m.id }),
                      "Queued again",
                    )
                  }
                >
                  Retry
                </Button>
              )}
            </li>
          ))}
          {!messages.length && <li className="py-2">No messages yet.</li>}
        </ul>
      </section>

      <section className={panel}>
        <h3 className="font-semibold">Audit log</h3>
        <ul className="mt-2 max-h-80 divide-y divide-border overflow-auto text-xs">
          {audit.map((l) => (
            <li key={l.id} className="py-2">
              {new Date(l.created_at).toLocaleString("en-ZA", { timeZone: "Africa/Johannesburg" })}{" "}
              · {name(l.ambassador_id)} · {l.action}
              <span className="block break-all text-muted-foreground">
                {JSON.stringify(l.detail)}
              </span>
            </li>
          ))}
          {!audit.length && <li className="py-2">No changes recorded yet.</li>}
        </ul>
        <Button
          size="sm"
          variant="outline"
          className="mt-3"
          onClick={() =>
            download(
              "ambassador-audit.csv",
              audit.map((l) => ({
                when: l.created_at,
                ambassador: name(l.ambassador_id),
                action: l.action,
                detail: JSON.stringify(l.detail),
              })),
            )
          }
        >
          Export audit log
        </Button>
      </section>
    </div>
  );
}
