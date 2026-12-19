import { Link } from "@tanstack/react-router";
import { Check, Mail } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";

import { useSession } from "@/components/session";
import { supabase } from "@/integrations/supabase/client";
import { trackEvent } from "@/lib/analytics";
import { subscribeNpi } from "@/lib/npi-magazine.functions";
import { cn } from "@/lib/utils";

/**
 * "Get every volume by email" (owner, 19 Dec 2026: use NO PUNT INTENDED. to build the email list).
 *
 * Signed out: an email, a required 18+ box and a separate, unticked box for Puntr news and offers. The weekly email is
 * what the form is for. Signed in: members turn on Puntr emails through their own account consent (the same record
 * as Account > Privacy), so they never end up on two lists.
 */
export function NpiSubscribe({
  slug,
  source,
  className,
}: {
  slug: string | null;
  source: "issue" | "landing";
  className?: string;
}) {
  const { t } = useTranslation("common");
  const { isSignedIn, profile, user, refreshProfile } = useSession();
  const uid = useId();
  const [email, setEmail] = useState("");
  const [adult, setAdult] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [website, setWebsite] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function memberOptIn() {
    if (!user) return;
    setBusy(true);
    setMsg(null);
    const { data: notice } = await supabase
      .from("notice_versions")
      .select("version")
      .eq("kind", "marketing")
      .order("effective_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const version = notice?.version;
    const { error } = version
      ? await supabase.rpc("record_consent", {
          p_purpose: "marketing_email",
          p_granted: true,
          p_notice_version: version,
          p_source: "npi",
        })
      : { error: new Error("no notice") };
    if (!error) {
      await supabase.from("profiles").update({ marketing_opt_in: true }).eq("id", user.id);
      await refreshProfile();
      trackEvent("npi_subscribed", { slug: slug ?? "archive", source, kind: "member" });
      setDone(true);
    } else setMsg(t("npi.mag.subscribe.error.error"));
    setBusy(false);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!adult) return setMsg(t("npi.mag.pdf.needAdult"));
    setBusy(true);
    setMsg(null);
    try {
      const r = await subscribeNpi({ data: { email, adult, marketing, slug, source, website } });
      if (r.ok) {
        setDone(true);
        trackEvent("npi_subscribed", {
          slug: slug ?? "archive",
          source,
          kind: marketing ? "weekly_and_marketing" : "weekly",
        });
      } else setMsg(t(`npi.mag.subscribe.error.${r.code}`));
    } catch {
      setMsg(t("npi.mag.subscribe.error.error"));
    } finally {
      setBusy(false);
    }
  }

  const memberOn = isSignedIn && profile?.marketing_opt_in === true;

  return (
    <section
      aria-labelledby={`${uid}-title`}
      className={cn("border-2 border-ink bg-card p-5 sm:p-6", className)}
    >
      <div className="flex items-start gap-3">
        <span
          className="grid size-10 shrink-0 place-items-center bg-ink text-ink-foreground"
          aria-hidden
        >
          <Mail className="size-5" />
        </span>
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-primary">
            {t("npi.mag.subscribe.kicker")}
          </p>
          <h2 id={`${uid}-title`} className="text-lg font-extrabold">
            {t("npi.mag.subscribe.title")}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">{t("npi.mag.subscribe.body")}</p>
        </div>
      </div>

      {done || memberOn ? (
        <p
          role="status"
          className="mt-4 flex items-center gap-2 text-sm font-semibold text-primary"
        >
          <Check className="size-4" aria-hidden />
          {isSignedIn ? t("npi.mag.subscribe.memberOn") : t("npi.mag.subscribe.done")}
        </p>
      ) : isSignedIn ? (
        <div className="mt-4 space-y-3">
          <p className="text-sm">{t("npi.mag.subscribe.memberBody")}</p>
          <button
            type="button"
            disabled={busy}
            onClick={() => void memberOptIn()}
            className="inline-flex h-11 items-center gap-2 bg-primary px-5 text-sm font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
          >
            <Mail className="size-4" aria-hidden />
            {t("npi.mag.subscribe.memberCta")}
          </button>
          <p className="text-xs text-muted-foreground">
            {t("npi.mag.subscribe.memberNote")}{" "}
            <Link to="/account/privacy" className="font-semibold text-primary hover:underline">
              {t("npi.mag.subscribe.memberLink")}
            </Link>
          </p>
          {msg && (
            <p role="status" className="text-sm text-destructive">
              {msg}
            </p>
          )}
        </div>
      ) : (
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
              checked={marketing}
              onChange={(e) => setMarketing(e.target.checked)}
              className="mt-1 size-4 accent-[var(--color-primary)]"
            />
            <span>{t("npi.mag.subscribe.marketing")}</span>
          </label>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {t("npi.mag.subscribe.privacy")}{" "}
            <Link to="/privacy" className="font-semibold text-primary hover:underline">
              {t("npi.privacy")}
            </Link>
          </p>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex h-11 items-center gap-2 bg-primary px-5 text-sm font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
          >
            <Mail className="size-4" aria-hidden />
            {busy ? t("npi.mag.subscribe.working") : t("npi.mag.subscribe.cta")}
          </button>
          {msg && (
            <p role="status" className="text-sm text-destructive">
              {msg}
            </p>
          )}
        </form>
      )}
    </section>
  );
}
