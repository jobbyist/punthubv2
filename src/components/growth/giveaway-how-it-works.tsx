import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import {
  loadFestiveCampaign,
  type FestiveCampaign,
  giveawayCopyArgs,
} from "@/lib/festive-campaign";

/** Entry rules for the monthly giveaway. Shown only while an admin has the giveaway open. */
export function GiveawayHowItWorks() {
  const { t, i18n } = useTranslation("leagues");
  const [c, setC] = useState<FestiveCampaign | null>(null);
  useEffect(() => {
    let live = true;
    void loadFestiveCampaign()
      .then((v) => live && setC(v))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);
  if (!c?.giveaway_open) return null;
  const rows = [
    [t("giveaway.tier1", { from: 4, to: (c.tier2_members ?? 8) - 1 }), "1"],
    [t("giveaway.tier2", { from: c.tier2_members ?? 8, to: (c.tier3_members ?? 15) - 1 }), "2"],
    [t("giveaway.tier3", { from: c.tier3_members ?? 15 }), "3"],
  ];
  return (
    <section
      id="giveaway"
      className="card-surface mb-8 border-primary p-5 sm:p-6"
      aria-labelledby="giveaway-title"
    >
      <p className="text-[10px] font-bold uppercase tracking-[.18em] text-primary">
        {t("festive.giveawayTag")}{" "}
        <span className="ml-1 border border-border px-1 text-muted-foreground">
          {t("festive.ad")}
        </span>
      </p>
      <h2 id="giveaway-title" className="mt-1 text-lg">
        {t("festive.giveawayTitle", giveawayCopyArgs(c, t, i18n.language))}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {t("giveaway.intro", { picks: c.min_picks ?? 15 })}
      </p>
      <ul className="mt-4 grid gap-2 sm:grid-cols-3">
        {rows.map(([label, n]) => (
          <li key={n} className="border border-border p-3 text-sm">
            <span className="block font-display text-2xl font-extrabold text-primary">{n}</span>
            <span className="text-xs text-muted-foreground">
              {n === "1" ? t("giveaway.entry1") : t("giveaway.entryN", { count: Number(n) })}
            </span>
            <span className="mt-1 block text-xs">{label}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-xs text-muted-foreground">
        {t("giveaway.rules", giveawayCopyArgs(c, t, i18n.language))}{" "}
        <Link to="/terms" hash="giveaway" className="underline underline-offset-2">
          {t("giveaway.rulesLink")}
        </Link>
      </p>
    </section>
  );
}
