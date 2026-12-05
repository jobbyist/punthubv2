import { markPromoDone } from "@/lib/exit-promo";
import { Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { usePhase } from "@/lib/phase";

import type { SupabaseClient } from "@supabase/supabase-js";

type Status =
  | { status: "loading" }
  | { status: "signed_out" | "founding_member" | "not_entered" }
  | { status: "submitted" | "disqualified"; platform: string; referrals: number };

const rpc = supabase as unknown as SupabaseClient;

/**
 * Prize-draw entry for members without a Founding number: share your referral link on an Instagram and/or TikTok story,
 * register the entry here, and the most qualified referrals win a place. Never shown on Facebook, never in a partner link.
 */
export function GiveawayReferralEntry() {
  const { t } = useTranslation("pages");
  const { giveawayOpen } = usePhase();
  const [state, setState] = useState<Status>({ status: "loading" });
  const [platform, setPlatform] = useState<"instagram" | "tiktok" | "both">("instagram");
  const [proof, setProof] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error: e } = await rpc.rpc("my_giveaway_referral_status");
    if (e || !data) return setState({ status: "not_entered" });
    setState(data as Status);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  if (state.status === "loading" || state.status === "signed_out") return null;

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setBusy(true);
    setError(null);
    const { data, error: e } = await rpc.rpc("submit_giveaway_referral_entry", {
      p_platform: platform,
      p_proof: proof,
    });
    setBusy(false);
    const status = (data as { status?: string } | null)?.status;
    if (e || status !== "entered") {
      setError(
        t(`giveawayReferral.error.${status ?? "failed"}`, {
          defaultValue: t("giveawayReferral.error.failed"),
        }),
      );
      return;
    }
    markPromoDone("draw");
    await load();
  };

  return (
    <section
      className="card-surface mt-5 border-primary/40 p-5 sm:p-7"
      aria-labelledby="giveaway-referral-title"
    >
      <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-primary">
        {t("giveawayReferral.eyebrow")}
      </p>
      <h2 id="giveaway-referral-title" className="mt-2 text-2xl font-bold">
        {t("giveawayReferral.title")}
      </h2>
      {state.status === "founding_member" ? (
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          {t("giveawayReferral.founding")}{" "}
          <Link to="/feedback" className="font-semibold text-primary underline underline-offset-4">
            {t("giveawayReferral.rulesLink")}
          </Link>
        </p>
      ) : (
        <>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            {t("giveawayReferral.body")}
          </p>
          {state.status === "submitted" ? (
            <p
              className="mt-4 border border-primary/30 bg-primary-soft px-3 py-2 text-sm font-semibold"
              role="status"
            >
              {t("giveawayReferral.entered", { count: state.referrals })}
            </p>
          ) : state.status === "disqualified" ? (
            <p className="mt-4 text-sm text-destructive" role="status">
              {t("giveawayReferral.disqualified")}
            </p>
          ) : !giveawayOpen ? (
            <p className="mt-4 text-sm font-semibold">{t("giveawayReferral.closed")}</p>
          ) : (
            <form className="mt-4 grid max-w-xl gap-3" onSubmit={submit}>
              <label className="grid gap-1 text-sm font-semibold">
                {t("giveawayReferral.platform")}
                <select
                  className="h-11 border border-border bg-background px-3 text-sm font-normal"
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value as typeof platform)}
                >
                  <option value="instagram">Instagram</option>
                  <option value="tiktok">TikTok</option>
                  <option value="both">Instagram + TikTok</option>
                </select>
              </label>
              <label className="grid gap-1 text-sm font-semibold">
                {t("giveawayReferral.proof")}
                <input
                  className="h-11 border border-border bg-background px-3 text-sm font-normal"
                  value={proof}
                  onChange={(e) => setProof(e.target.value)}
                  minLength={3}
                  maxLength={300}
                  required
                  placeholder={t("giveawayReferral.proofPlaceholder")}
                />
              </label>
              {error ? (
                <p className="text-sm text-destructive" role="alert">
                  {error}
                </p>
              ) : null}
              <div>
                <Button type="submit" disabled={busy}>
                  {t("giveawayReferral.submit")}
                </Button>
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {t("giveawayReferral.fine")}
              </p>
            </form>
          )}
        </>
      )}
    </section>
  );
}
