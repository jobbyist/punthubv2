import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAsync } from "@/hooks/use-async";
import { supabase } from "@/integrations/supabase/client";
import {
  startResponsiblePlayRestriction,
  requestResponsiblePlayReinstatement,
  submitCounsellingRequest,
  adminResponsiblePlayOverview,
  adminReviewResponsiblePlayReinstatement,
} from "@/lib/responsible-play.functions";
export function ResponsiblePlayControls() {
  const [kind, setKind] = useState<"self_exclusion" | "take_a_break">("self_exclusion"),
    [duration, setDuration] = useState("6"),
    [busy, setBusy] = useState(false),
    [form, setForm] = useState(false);
  const [name, N] = useState(""),
    [contact, C] = useState(""),
    [method, M] = useState("email"),
    [time, T] = useState("any"),
    [message, S] = useState(""),
    [consent, Q] = useState(false);
  const [tick, setTick] = useState(0);
  const { data: active } = useAsync(async () => {
    const { data } = await (supabase.from("responsible_play_restrictions" as any) as any)
      .select("id,kind,status,ends_at,reinstatement_eligible_at")
      .in("status", ["active", "reinstatement_requested"])
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    return data;
  }, [tick]);
  async function start() {
    if (
      !window.confirm(
        "This immediately locks your Puntr account. A self-exclusion cannot be reversed before its selected end date. Continue?",
      )
    )
      return;
    setBusy(true);
    const r = await startResponsiblePlayRestriction({ data: { kind, duration: Number(duration) } });
    setBusy(false);
    if (!r.ok) {
      toast.error(r.message);
      return;
    }
    toast.success("Restriction activated.");
    setTick((x) => x + 1);
  }
  async function reinstate() {
    setBusy(true);
    const r = await requestResponsiblePlayReinstatement();
    setBusy(false);
    if (!r.ok) {
      toast.error(r.message);
      return;
    }
    toast.success("Request sent. Your account remains locked pending manual admin approval.");
    setTick((x) => x + 1);
  }
  async function counselling(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const r = await submitCounsellingRequest({
      data: {
        preferredName: name,
        contactDetail: contact,
        contactMethod: method,
        preferredTime: time,
        message,
        consent,
      },
    });
    setBusy(false);
    if (!r.ok) {
      toast.error(r.message);
      return;
    }
    toast.success("Referral request sent to Puntr support.");
    setForm(false);
    N("");
    C("");
    S("");
    Q(false);
  }
  return (
    <div className="space-y-5">
      <section className="card-surface p-5">
        <p className="text-xs font-bold text-primary">Your wellbeing comes first</p>
        <h2 className="mt-1 text-2xl font-bold">Account access controls</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          These controls restrict Puntr only. They do not automatically exclude you from independent
          bookmakers; contact each operator directly for bookmaker-level exclusion.
        </p>
        {active ? (
          <div className="mt-4 rounded-xl border border-primary/30 bg-primary/5 p-4">
            <b>
              {active.kind === "self_exclusion" ? "Self-exclusion" : "Take A Break"} ·{" "}
              {active.status}
            </b>
            <p className="mt-1 text-sm text-muted-foreground">
              {active.ends_at
                ? "Until " + new Date(active.ends_at).toLocaleDateString()
                : "Indefinite restriction"}
            </p>
            {active.status === "reinstatement_requested" ? (
              <p className="mt-3 text-sm font-semibold">
                Awaiting manual admin approval. Access remains locked.
              </p>
            ) : (
              active.reinstatement_eligible_at &&
              new Date(active.reinstatement_eligible_at) <= new Date() && (
                <Button className="mt-3" disabled={busy} onClick={() => void reinstate()}>
                  Request reinstatement
                </Button>
              )
            )}
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            <div className="flex gap-2">
              <Button
                variant={kind === "self_exclusion" ? "default" : "outline"}
                onClick={() => {
                  setKind("self_exclusion");
                  setDuration("6");
                }}
              >
                Self-exclusion
              </Button>
              <Button
                variant={kind === "take_a_break" ? "default" : "outline"}
                onClick={() => {
                  setKind("take_a_break");
                  setDuration("1");
                }}
              >
                Take A Break
              </Button>
            </div>
            <Label>{kind === "self_exclusion" ? "Exclusion period" : "Break duration"}</Label>
            <select
              className="h-10 w-full rounded-lg border border-input bg-background px-3"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
            >
              {(kind === "self_exclusion"
                ? [
                    ["6", "6 months (minimum)"],
                    ["12", "12 months"],
                    ["24", "24 months"],
                    ["0", "Indefinite"],
                  ]
                : [
                    ["1", "24 hours"],
                    ["7", "7 days"],
                    ["30", "30 days"],
                  ]
              ).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
            <Button variant="destructive" disabled={busy} onClick={() => void start()}>
              {kind === "self_exclusion" ? "Activate self-exclusion" : "Start Take A Break"}
            </Button>
          </div>
        )}
      </section>
      <section className="card-surface p-5">
        <h3 className="text-lg font-bold">Get counselling or a referral</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Request confidential follow-up from Puntr support for onward referral. Puntr is not a
          counselling provider.
        </p>
        <Button className="mt-3" variant="outline" onClick={() => setForm((v) => !v)}>
          {form ? "Close form" : "Request a referral"}
        </Button>
        {form && (
          <form onSubmit={counselling} className="mt-4 space-y-3 border-t border-border pt-4">
            <div>
              <Label>Preferred name</Label>
              <Input value={name} onChange={(e) => N(e.target.value)} required maxLength={80} />
            </div>
            <div>
              <Label>Contact detail (email, phone or WhatsApp)</Label>
              <Input value={contact} onChange={(e) => C(e.target.value)} required maxLength={160} />
            </div>
            <div>
              <Label>Preferred contact method</Label>
              <select
                className="h-10 w-full rounded-lg border border-input bg-background px-3"
                value={method}
                onChange={(e) => M(e.target.value)}
              >
                <option value="email">Email</option>
                <option value="phone">Phone</option>
                <option value="whatsapp">WhatsApp</option>
              </select>
            </div>
            <div>
              <Label>Preferred time</Label>
              <select
                className="h-10 w-full rounded-lg border border-input bg-background px-3"
                value={time}
                onChange={(e) => T(e.target.value)}
              >
                <option value="any">Any</option>
                <option value="morning">Morning</option>
                <option value="afternoon">Afternoon</option>
                <option value="evening">Evening</option>
              </select>
            </div>
            <div>
              <Label>Optional note (do not include medical or sensitive details)</Label>
              <Textarea value={message} onChange={(e) => S(e.target.value)} maxLength={500} />
            </div>
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                required
                checked={consent}
                onChange={(e) => Q(e.target.checked)}
                className="mt-1"
              />
              I consent to Puntr using these details to arrange an onward referral and contact me
              about this request.
            </label>
            <Button type="submit" disabled={busy || !consent}>
              Submit confidential request
            </Button>
          </form>
        )}
      </section>
    </div>
  );
}
export function AdminResponsiblePlayTab() {
  const [tick, setTick] = useState(0),
    [busy, setBusy] = useState(false);
  const { data, loading } = useAsync(() => adminResponsiblePlayOverview(), [tick]);
  async function review(id: string, approve: boolean) {
    setBusy(true);
    const r = await adminReviewResponsiblePlayReinstatement({ data: { id, approve } });
    setBusy(false);
    if (!r.ok) {
      toast.error(r.message);
      return;
    }
    toast.success(approve ? "Access restored." : "Request denied; access remains locked.");
    setTick((x) => x + 1);
  }
  return (
    <div className="space-y-5">
      <section className="card-surface p-5">
        <h3 className="font-bold">Reinstatement review queue</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Manual approval is required before access is restored.
        </p>
        {loading ? (
          <p className="mt-3 text-sm">Loading…</p>
        ) : !data?.restrictions?.length ? (
          <p className="mt-3 text-sm text-muted-foreground">No restriction records.</p>
        ) : (
          data.restrictions.map((r: any) => (
            <div
              key={r.id}
              className="flex flex-wrap items-center justify-between gap-3 border-t border-border py-3"
            >
              <div>
                <b>
                  {r.kind} · {r.status}
                </b>
                <p className="text-xs text-muted-foreground">
                  Member {r.user_id} ·{" "}
                  {r.ends_at ? new Date(r.ends_at).toLocaleString() : "Indefinite"}
                </p>
              </div>
              {r.status === "reinstatement_requested" && (
                <div className="flex gap-2">
                  <Button disabled={busy} onClick={() => void review(r.id, true)}>
                    Approve
                  </Button>
                  <Button
                    disabled={busy}
                    variant="destructive"
                    onClick={() => void review(r.id, false)}
                  >
                    Deny
                  </Button>
                </div>
              )}
            </div>
          ))
        )}
      </section>
      <section className="card-surface p-5">
        <h3 className="font-bold">Counselling referral requests</h3>
        {!data?.counselling?.length ? (
          <p className="mt-3 text-sm text-muted-foreground">No requests.</p>
        ) : (
          data.counselling.map((r: any) => (
            <div key={r.id} className="border-t border-border py-3">
              <b>{r.preferred_name}</b>
              <p className="text-sm">
                {r.contact_method}: {r.contact_detail} · {r.preferred_time}
              </p>
              {r.message && <p className="text-sm text-muted-foreground">{r.message}</p>}
              <p className="text-xs text-muted-foreground">
                {r.status} · {new Date(r.created_at).toLocaleString()} · {r.user_id}
              </p>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
