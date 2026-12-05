import type { SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { useSession } from "@/components/session";
import { supabase } from "@/integrations/supabase/client";

const db = supabase as unknown as SupabaseClient;

const BOOKMAKERS = [
  ["betway", "Betway"],
  ["hollywoodbets", "Hollywoodbets"],
  ["supabets", "Supabets"],
  ["sportingbet-sa", "Sportingbet"],
  ["playabets", "Playabets"],
  ["betfair", "Betfair"],
  ["10bet", "10bet"],
  ["world-sports-betting", "World Sports Betting"],
] as const;

/** Records which bookmaker a member already uses. A preference only: no links, registration or odds. */
export function BookmakerPicker({ done, onSaved }: { done: boolean; onSaved: () => void }) {
  const { t } = useTranslation("quests");
  const { user } = useSession();
  const [selected, setSelected] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user) return;
    let live = true;
    void db
      .from("member_preferences")
      .select("preferred_bookmaker")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        const value = (data as { preferred_bookmaker?: string | null } | null)?.preferred_bookmaker;
        if (live) setSelected(value ?? "");
      });
    return () => {
      live = false;
    };
  }, [user]);

  async function save(value: string) {
    if (!user) return;
    setBusy(true);
    const { error } = await db
      .from("member_preferences")
      .upsert({ user_id: user.id, preferred_bookmaker: value }, { onConflict: "user_id" });
    setBusy(false);
    if (error) {
      toast.error(t("kickoff.bookmakerError"));
      return;
    }
    setSelected(value);
    toast.success(t("kickoff.bookmakerSaved"));
    onSaved();
  }

  return (
    <div
      role="group"
      aria-label={t("kickoff.bookmakerLabel")}
      className="flex max-w-full flex-wrap justify-end gap-1.5"
    >
      {BOOKMAKERS.map(([value, label]) => (
        <button
          key={value}
          type="button"
          aria-pressed={selected === value}
          disabled={busy || done}
          onClick={() => void save(value)}
          className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold transition-colors ${
            selected === value
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-background text-muted-foreground hover:border-primary/40"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
