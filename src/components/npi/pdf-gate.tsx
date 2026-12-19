import { Link } from "@tanstack/react-router";
import { Download } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";

import { useSession } from "@/components/session";
import { trackEvent } from "@/lib/analytics";
import { requestNpiPdf } from "@/lib/npi-magazine.functions";

/**
 * The email-gated PDF. Asks for an email and an 18+ confirmation; a separate, unticked box asks for an email when a
 * new volume is out (never pre-ticked, never required). On success the browser downloads the PDF from a 10-minute link.
 */
export function NpiPdfGate({
  issueId,
  volume,
  slug,
  id = "download",
}: {
  issueId: string;
  volume: number;
  slug: string;
  id?: string;
}) {
  const { t } = useTranslation("common");
  const { user } = useSession();
  const uid = useId();
  const [email, setEmail] = useState(user?.email ?? "");
  const [adult, setAdult] = useState(false);
  const [alerts, setAlerts] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [website, setWebsite] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [link, setLink] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!adult) {
      setMsg({ ok: false, text: t("npi.mag.pdf.needAdult") });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const r = await requestNpiPdf({
        data: { issueId, email, adult, alerts, marketing, website },
      });
      if (r.ok) {
        setLink(r.url);
        setMsg({ ok: true, text: t("npi.mag.pdf.ready") });
        trackEvent("npi_pdf_downloaded", {
          volume,
          slug,
          kind: alerts ? "with_alerts" : "pdf_only",
        });
        if (alerts || marketing)
          trackEvent("npi_subscribed", {
            slug,
            source: "pdf",
            kind: marketing ? "weekly_and_marketing" : "weekly",
          });
        window.location.assign(r.url);
      } else setMsg({ ok: false, text: t(`npi.mag.pdf.error.${r.code}`) });
    } catch {
      setMsg({ ok: false, text: t("npi.mag.pdf.error.error") });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      id={id}
      aria-labelledby={`${uid}-title`}
      className="border border-border bg-card p-5 sm:p-6"
    >
      <div className="flex items-start gap-3">
        <span
          className="grid size-10 shrink-0 place-items-center bg-primary text-primary-foreground"
          aria-hidden
        >
          <Download className="size-5" />
        </span>
        <div>
          <h2 id={`${uid}-title`} className="text-lg font-extrabold">
            {t("npi.mag.pdf.title")}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">{t("npi.mag.pdf.body")}</p>
        </div>
      </div>
      <form onSubmit={(e) => void submit(e)} className="mt-4 space-y-3" noValidate>
        <div>
          <label htmlFor={`${uid}-email`} className="text-sm font-semibold">
            {t("npi.email")}
          </label>
          <input
            id={`${uid}-email`}
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 h-11 w-full border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        {/* Spam trap: people never see or fill this. */}
        <input
          type="text"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
          className="hidden"
          name="website"
        />
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            checked={adult}
            onChange={(e) => setAdult(e.target.checked)}
            className="mt-1 size-4 accent-[var(--color-primary)]"
          />
          <span>{t("npi.mag.pdf.adult")}</span>
        </label>
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            checked={alerts}
            onChange={(e) => setAlerts(e.target.checked)}
            className="mt-1 size-4 accent-[var(--color-primary)]"
          />
          <span>{t("npi.mag.pdf.alerts")}</span>
        </label>
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            checked={marketing}
            onChange={(e) => setMarketing(e.target.checked)}
            className="mt-1 size-4 accent-[var(--color-primary)]"
          />
          <span>{t("npi.mag.subscribe.marketing")}</span>
        </label>
        <p className="text-xs leading-relaxed text-muted-foreground">
          {t("npi.mag.pdf.privacy")}{" "}
          <Link to="/privacy" className="font-semibold text-primary hover:underline">
            {t("npi.privacy")}
          </Link>
        </p>
        <button
          type="submit"
          disabled={busy}
          className="inline-flex h-11 items-center gap-2 bg-primary px-5 text-sm font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
        >
          <Download className="size-4" aria-hidden />
          {busy ? t("npi.mag.pdf.working") : t("npi.mag.pdf.cta")}
        </button>
        {msg && (
          <p role="status" className={`text-sm ${msg.ok ? "text-primary" : "text-destructive"}`}>
            {msg.text}{" "}
            {link && (
              <a href={link} className="font-semibold underline">
                {t("npi.mag.pdf.again")}
              </a>
            )}
          </p>
        )}
      </form>
    </section>
  );
}
