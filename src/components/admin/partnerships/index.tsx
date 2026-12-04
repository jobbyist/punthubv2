import { useState } from "react";

import { Campaigns } from "./campaigns";
import { Dashboard } from "./dashboard";
import { DataAuthorisations } from "./data";
import { Services } from "./services";
import { Documents } from "./documents";
import { Performance } from "./performance";
import { Pipeline } from "./pipeline";
import { usePartnerData } from "./shared";

const TABS = [
  "Dashboard",
  "Pipeline",
  "Documents",
  "Campaigns",
  "Performance",
  "Services",
  "Data",
] as const;

export function Partnerships() {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Dashboard");
  const store = usePartnerData();
  const View = {
    Dashboard,
    Pipeline,
    Documents,
    Campaigns,
    Performance,
    Services,
    Data: DataAuthorisations,
  }[tab];
  return (
    <div className="space-y-4">
      <div
        className="flex gap-1 overflow-x-auto border-b border-border"
        role="tablist"
        aria-label="Bookmaker partnerships"
      >
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`shrink-0 border-b-2 px-3 py-2 text-sm font-semibold ${tab === t ? "border-primary text-primary" : "border-transparent text-muted-foreground"}`}
          >
            {t}
          </button>
        ))}
      </div>
      {store.error && (
        <p role="alert" className="border border-amber-500/60 p-3 text-sm">
          Some partnership data could not be loaded: {store.error}
        </p>
      )}
      {store.loading ? (
        <p className="text-sm text-muted-foreground">Loading partnerships…</p>
      ) : (
        <View store={store} />
      )}
    </div>
  );
}
