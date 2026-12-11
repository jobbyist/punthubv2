import { Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { trackEvent } from "@/lib/analytics";
import { joinNpiWaitlist } from "@/lib/npi.functions";

/** The NO PUNT INTENDED waiting-list form, shared by the pop-up and the landing page. */
export function NpiForm({
  source,
  initialEmail = "",
  authenticated,
  onJoined,
  onNavigate,
}: {
  source: "popup" | "landing";
  initialEmail?: string;
  authenticated: boolean;
  onJoined?: () => void;
  onNavigate?: () => void;
}) {
  const { t } = useTranslation("common");
  const [email, setEmail] = useState(initialEmail);
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState("");
  const [status, setStatus] = useState<"idle" | "busy" | "done" | "error">("idle");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setStatus("busy");
    try {
      const r = await joinNpiWaitlist({ data: { email, consent, website, source } });
      if (!r.ok) return setStatus("error");
      onJoined?.();
      setStatus("done");
      trackEvent("npi_waitlist_joined", { authenticated, source });
    } catch {
      setStatus("error");
    }
  }

  if (status === "done")
    return (
      <p role="status" className="bg-primary-soft p-3 text-sm font-semibold">
        {t("npi.done")}
      </p>
    );

  return (
    <form onSubmit={(e) => void submit(e)} className="space-y-3">
      <Input
        type="email"
        required
        autoComplete="email"
        aria-label={t("npi.email")}
        placeholder={t("npi.email")}
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        className="rounded-none"
      />
      <input
        tabIndex={-1}
        autoComplete="off"
        aria-hidden
        className="hidden"
        value={website}
        onChange={(e) => setWebsite(e.target.value)}
      />
      <label className="flex items-start gap-2 text-xs">
        <input
          type="checkbox"
          required
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          className="mt-0.5 accent-primary"
        />
        <span>
          {t("npi.consent")}{" "}
          <Link to="/privacy" className="text-primary underline" onClick={onNavigate}>
            {t("npi.privacy")}
          </Link>
        </span>
      </label>
      {status === "error" && (
        <p role="alert" className="text-xs text-destructive">
          {t("npi.error")}
        </p>
      )}
      <Button type="submit" className="w-full rounded-none" disabled={status === "busy"}>
        {t("npi.join")}
      </Button>
    </form>
  );
}
