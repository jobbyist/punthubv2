import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAsync } from "@/hooks/use-async";
import {
  adminCancelCampaign,
  adminDraftMatchEmails,
  adminEmailOverview,
  adminPreviewCampaign,
  adminSaveCampaign,
  adminSaveEmailTemplate,
  adminSendCampaign,
  adminSetAutomation,
  adminTestCampaign,
} from "@/lib/email-admin.functions";
import { EMAIL_PROVIDERS } from "@/lib/email/registry";

type Overview = Awaited<ReturnType<typeof adminEmailOverview>>;
type Email = Overview["emails"][number];
type Campaign = Overview["campaigns"][number];
type Outcome = { ok: boolean; message?: string };

const panel = "card-surface p-5";
const selectClass = "h-9 border border-input bg-background px-2 text-sm";

function useRun(done: () => void) {
  const { t } = useTranslation("admin");
  const [busy, setBusy] = useState(false);
  async function run(action: () => Promise<Outcome>) {
    setBusy(true);
    try {
      const res = await action();
      if (res.ok) {
        toast.success(res.message ?? t("emails.saved"));
        done();
      } else toast.error(res.message ?? t("emails.error"));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("emails.error"));
    } finally {
      setBusy(false);
    }
  }
  return { busy, run };
}

function Select<T extends string>(props: {
  label: string;
  value: T;
  options: readonly T[];
  text: (v: T) => string;
  onChange: (v: T) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="text-muted-foreground">{props.label}</span>
      <select
        className={selectClass}
        value={props.value}
        onChange={(e) => props.onChange(e.target.value as T)}
      >
        {props.options.map((o) => (
          <option key={o} value={o}>
            {props.text(o)}
          </option>
        ))}
      </select>
    </label>
  );
}

const providerName = (p: string) => (p === "brevo" ? "Brevo" : "Resend");

function TemplateRow({ email, reload }: { email: Email; reload: () => void }) {
  const { t } = useTranslation("admin");
  const [provider, setProvider] = useState(email.provider);
  const [subject, setSubject] = useState(email.subject ?? "");
  const [heading, setHeading] = useState(email.heading ?? "");
  const [body, setBody] = useState(email.body ?? "");
  const { busy, run } = useRun(reload);
  const edited = Boolean(email.subject || email.heading || email.body);
  return (
    <li className="py-3">
      <details>
        <summary className="cursor-pointer text-sm font-semibold">
          {email.name}
          <span className="ml-2 text-xs font-normal text-muted-foreground">
            {providerName(email.provider)}
            {edited ? ` · ${t("emails.edited")}` : ""}
          </span>
        </summary>
        <div className="mt-3 space-y-2">
          <Select
            label={t("emails.provider")}
            value={provider}
            options={EMAIL_PROVIDERS}
            text={providerName}
            onChange={setProvider}
          />
          <Input
            value={subject}
            maxLength={140}
            placeholder={t("emails.subjectOverride")}
            onChange={(e) => setSubject(e.target.value)}
          />
          <Input
            value={heading}
            maxLength={140}
            placeholder={t("emails.headingOverride")}
            onChange={(e) => setHeading(e.target.value)}
          />
          <Textarea
            value={body}
            maxLength={5000}
            rows={3}
            placeholder={t("emails.noteOverride")}
            onChange={(e) => setBody(e.target.value)}
          />
          <Button
            size="sm"
            disabled={busy}
            onClick={() =>
              void run(() =>
                adminSaveEmailTemplate({
                  data: { key: email.key, provider, subject, heading, body },
                }),
              )
            }
          >
            {t("emails.save")}
          </Button>
        </div>
      </details>
    </li>
  );
}

function CampaignForm({ campaign, reload }: { campaign: Campaign | null; reload: () => void }) {
  const { t } = useTranslation("admin");
  const [form, setForm] = useState({
    name: campaign?.name ?? "",
    kind: campaign?.kind ?? ("service" as const),
    audience: campaign?.audience ?? ("all" as const),
    provider: campaign?.provider ?? ("resend" as const),
    subject: campaign?.subject ?? "",
    heading: campaign?.heading ?? "",
    content: campaign?.content ?? "",
    ctaLabel: campaign?.ctaLabel ?? "",
    ctaUrl: campaign?.ctaUrl ?? "",
  });
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) =>
    setForm((f) => ({ ...f, [k]: v }));
  const { busy, run } = useRun(reload);
  const draft = !campaign || campaign.status === "draft";
  const [html, setHtml] = useState<string | null>(null);
  const dirty =
    !!campaign &&
    (["name", "kind", "audience", "provider", "subject", "content"] as const).some(
      (k) => form[k] !== campaign[k],
    );
  return (
    <div className="space-y-2">
      {draft ? (
        <>
          <Input
            value={form.name}
            maxLength={80}
            placeholder={t("emails.name")}
            onChange={(e) => set("name", e.target.value)}
          />
          <div className="flex flex-wrap gap-3">
            <Select
              label={t("emails.type")}
              value={form.kind}
              options={["service", "marketing"] as const}
              text={(v) => t(`emails.kind.${v}`)}
              onChange={(v) => set("kind", v)}
            />
            <Select
              label={t("emails.audience")}
              value={form.audience}
              options={["all", "founding"] as const}
              text={(v) => t(`notify.aud.${v}`)}
              onChange={(v) => set("audience", v)}
            />
            <Select
              label={t("emails.provider")}
              value={form.provider}
              options={EMAIL_PROVIDERS}
              text={providerName}
              onChange={(v) => set("provider", v)}
            />
          </div>
          <p className="text-xs text-muted-foreground">{t(`emails.kindHint.${form.kind}`)}</p>
          <Input
            value={form.subject}
            maxLength={140}
            placeholder={t("emails.subject")}
            onChange={(e) => set("subject", e.target.value)}
          />
          <Input
            value={form.heading}
            maxLength={140}
            placeholder={t("emails.heading")}
            onChange={(e) => set("heading", e.target.value)}
          />
          <Textarea
            value={form.content}
            maxLength={5000}
            rows={8}
            placeholder={t("emails.content")}
            onChange={(e) => set("content", e.target.value)}
          />
          <div className="grid gap-2 sm:grid-cols-2">
            <Input
              value={form.ctaLabel}
              maxLength={40}
              placeholder={t("emails.ctaLabel")}
              onChange={(e) => set("ctaLabel", e.target.value)}
            />
            <Input
              value={form.ctaUrl}
              maxLength={300}
              placeholder={t("emails.ctaUrl")}
              onChange={(e) => set("ctaUrl", e.target.value)}
            />
          </div>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">{campaign.subject}</p>
      )}
      <div className="flex flex-wrap gap-2">
        {draft && (
          <Button
            size="sm"
            disabled={busy}
            onClick={() =>
              void run(() => adminSaveCampaign({ data: { ...form, id: campaign?.id ?? null } }))
            }
          >
            {t("emails.saveDraft")}
          </Button>
        )}
        {campaign && (
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() =>
              void adminPreviewCampaign({ data: { id: campaign.id } }).then((r) =>
                setHtml(r?.html ?? null),
              )
            }
          >
            {t("emails.preview")}
          </Button>
        )}
        {campaign?.automationKey && (
          <Button
            size="sm"
            disabled={busy || (draft && dirty)}
            onClick={() => {
              if (!draft || window.confirm(t("emails.confirmOn")))
                void run(() => adminSetAutomation({ data: { id: campaign.id, on: draft } }));
            }}
          >
            {draft ? t("emails.switchOn") : t("emails.switchOff")}
          </Button>
        )}
        {campaign && draft && (
          <>
            <Button
              size="sm"
              variant="outline"
              disabled={busy || dirty}
              onClick={() => void run(() => adminTestCampaign({ data: { id: campaign.id } }))}
            >
              {t("emails.test")}
            </Button>
            {!campaign.automationKey && (
              <Button
                size="sm"
                disabled={busy || dirty}
                onClick={() => {
                  if (window.confirm(t("emails.confirmSend")))
                    void run(() => adminSendCampaign({ data: { id: campaign.id } }));
                }}
              >
                {t("emails.send")}
              </Button>
            )}
          </>
        )}
        {campaign?.status === "sending" && campaign.queued > 0 && (
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => void run(() => adminCancelCampaign({ data: { id: campaign.id } }))}
          >
            {t("emails.cancel")}
          </Button>
        )}
      </div>
      {html && (
        <iframe
          title={t("emails.preview")}
          sandbox=""
          srcDoc={html}
          className="h-[600px] w-full border border-border bg-white"
        />
      )}
    </div>
  );
}

/** Admin > Emails: campaigns, and the wording and provider of every system email. */
export function EmailsAdmin() {
  const { t } = useTranslation("admin");
  const [tick, setTick] = useState(0);
  const { data, failed } = useAsync(() => adminEmailOverview(), [tick]);
  const reload = () => setTick((n) => n + 1);
  const { busy, run } = useRun(reload);
  if (failed) return <p className="text-sm text-muted-foreground">{t("emails.error")}</p>;
  if (!data) return <p className="text-sm text-muted-foreground">…</p>;
  return (
    <div className="space-y-5">
      <section className={panel} aria-labelledby="email-quota">
        <h2 id="email-quota" className="text-lg">
          {t("emails.quota.title")}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("emails.quota.hint")}</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {(["resend", "brevo"] as const).map((p) => {
            const b = data.budgets[p];
            const share = b.dailyCap > 0 ? Math.min(1, b.today / b.dailyCap) : 0;
            return (
              <div key={p} className="border border-border p-3">
                <p className="text-sm font-bold">
                  {providerName(p)}{" "}
                  <span className="text-xs font-normal text-muted-foreground">
                    {p === "resend" ? t("emails.quota.primary") : t("emails.quota.fallback")}
                    {!data.configured[p] && ` · ${t("emails.quota.notSetUp")}`}
                  </span>
                </p>
                <p className="mt-1 font-display text-2xl font-extrabold tnum">
                  {b.today}{" "}
                  <span className="text-sm font-semibold text-muted-foreground">
                    / {b.dailyCap} {t("emails.quota.today")}
                  </span>
                </p>
                <div
                  className="mt-2 h-2 bg-muted"
                  role="progressbar"
                  aria-valuenow={b.today}
                  aria-valuemax={b.dailyCap}
                >
                  <div
                    className={`h-2 ${share >= 0.8 ? "bg-destructive" : "bg-primary"}`}
                    style={{ width: `${share * 100}%` }}
                  />
                </div>
                <p className="mt-2 text-xs text-muted-foreground tnum">
                  {t("emails.quota.month", { used: b.month, cap: b.monthlyCap })}
                </p>
              </div>
            );
          })}
        </div>
      </section>
      <section className={panel}>
        <h2 className="text-lg">{t("emails.campaigns")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("emails.reach", data.reach)}</p>
        {!data.configured.brevo && (
          <p className="mt-1 text-sm text-destructive">{t("emails.brevoMissing")}</p>
        )}
        <Button
          className="mt-3"
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={() => void run(() => adminDraftMatchEmails())}
        >
          {t("emails.draftMatches")}
        </Button>
        <ul className="mt-3 divide-y divide-border">
          <li className="py-3">
            <details>
              <summary className="cursor-pointer text-sm font-semibold text-primary">
                {t("emails.new")}
              </summary>
              <div className="mt-3">
                <CampaignForm campaign={null} reload={reload} />
              </div>
            </details>
          </li>
          {data.campaigns.map((c) => (
            <li key={c.id} className="py-3">
              <details>
                <summary className="cursor-pointer text-sm font-semibold">
                  {c.name}
                  <span className="ml-2 text-xs font-normal text-muted-foreground">
                    {c.status} · {providerName(c.provider)} ·{" "}
                    {t("emails.counts", { queued: c.queued, sent: c.sent, failed: c.failed })}
                  </span>
                </summary>
                <div className="mt-3">
                  <CampaignForm key={JSON.stringify(c)} campaign={c} reload={reload} />
                </div>
              </details>
            </li>
          ))}
        </ul>
      </section>
      <section className={panel}>
        <h2 className="text-lg">{t("emails.system")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("emails.systemHint")}</p>
        <ul className="mt-3 divide-y divide-border">
          {data.emails.map((e) => (
            <TemplateRow key={`${e.key}-${tick}`} email={e} reload={reload} />
          ))}
        </ul>
      </section>
    </div>
  );
}
