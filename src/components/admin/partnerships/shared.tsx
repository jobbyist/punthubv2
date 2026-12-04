import { useCallback, useEffect, useState } from "react";
import type { ReactNode } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import type { Profile, Revenue } from "@/lib/partners/report";

export const db = supabase as unknown as SupabaseClient;
export const panel = "card-surface p-4 sm:p-5";
export const field = "h-10 w-full border border-input bg-background px-3 text-sm";
export const BUCKET = "puntr-internal-documents";

export type Partner = {
  id: string;
  slug: string;
  name: string;
  status: string;
  contact_name: string | null;
  contact_email: string | null;
  notes: string | null;
  licence_checked_at: string | null;
  licence_notes: string | null;
  tracking_link: string | null;
};
export type Campaign = {
  id: string;
  name: string;
  status: string;
  objective: string;
  partner_id: string | null;
  code: string | null;
  budget_amount: number | null;
  budget_currency: string;
  commercial_value_zar: number | null;
  value_status: string;
  starts_at: string | null;
  ends_at: string | null;
  renewal_reminder_date: string | null;
  notes: string;
};
export type Placement = {
  id: string;
  partner_id: string;
  campaign_id: string;
  placement: string;
  starts_on: string;
  ends_on: string;
};
export type Doc = {
  id: string;
  group_id: string;
  version: number;
  partner_id: string | null;
  doc_type: string;
  title: string;
  visibility: "internal" | "external";
  storage_path: string;
  file_name: string;
  file_size: number | null;
  created_at: string;
};
export type MonthlyReport = {
  id: string;
  partner_id: string;
  month: string;
  status: "draft" | "sent";
  sent_at: string | null;
};
export type Data = {
  partners: Partner[];
  profiles: Profile[];
  campaigns: Campaign[];
  placements: Placement[];
  documents: Doc[];
  revenue: Revenue[];
  reports: MonthlyReport[];
  admins: { id: string; username: string | null }[];
};

const EMPTY: Data = {
  partners: [],
  profiles: [],
  campaigns: [],
  placements: [],
  documents: [],
  revenue: [],
  reports: [],
  admins: [],
};

export function usePartnerData() {
  const [data, setData] = useState<Data>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(async () => {
    const results = await Promise.all([
      db
        .from("affiliate_partners")
        .select(
          "id,slug,name,status,contact_name,contact_email,notes,licence_checked_at,licence_notes,tracking_link",
        )
        .eq("category", "bookmaker")
        .order("name"),
      db.from("partnership_profiles").select("*"),
      db
        .from("marketing_campaigns")
        .select("*")
        .not("partner_id", "is", null)
        .order("created_at", { ascending: false }),
      db.from("partner_placements").select("*").order("starts_on", { ascending: false }),
      db.from("partnership_documents").select("*").order("created_at", { ascending: false }),
      db.from("partnership_revenue").select("*").order("revenue_month", { ascending: false }),
      db.from("partner_reports").select("*").order("month", { ascending: false }),
      db.from("profiles").select("id,username").eq("role", "admin"),
    ]);
    const failed = results.slice(0, 7).find((r) => r.error);
    setError(failed?.error?.message ?? null);
    const [p, pr, c, pl, d, rv, rp, a] = results.map((r) => r.data ?? []);
    setData({
      partners: p,
      profiles: pr,
      campaigns: c,
      placements: pl,
      documents: d,
      revenue: rv,
      reports: rp,
      admins: a,
    } as unknown as Data);
    setLoading(false);
  }, []);
  useEffect(() => {
    void reload();
  }, [reload]);
  /** Runs a write, reports the result and reloads. */
  const run = useCallback(
    async (action: PromiseLike<{ error: { message: string } | null }>, success: string) => {
      const { error: e } = await action;
      if (e) {
        toast.error(e.message);
        return false;
      }
      toast.success(success);
      await reload();
      return true;
    },
    [reload],
  );
  return { data, loading, error, reload, run };
}
export type PartnerData = ReturnType<typeof usePartnerData>;

export function Field({
  label,
  children,
  className = "",
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`block text-xs font-medium ${className}`}>
      <span className="mb-1 block text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

export function Badge({
  children,
  tone = "muted",
}: {
  children: ReactNode;
  tone?: "good" | "warn" | "muted";
}) {
  const tones = {
    good: "border-primary/50 text-primary",
    warn: "border-amber-500/60 text-amber-800 dark:text-amber-300",
    muted: "border-border text-muted-foreground",
  };
  return (
    <span
      className={`inline-block border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

export const label = (s: string) => s.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
export const rand = (n: number) =>
  `R${Number(n).toLocaleString("en-ZA", { maximumFractionDigits: 2 })}`;

export function download(name: string, data: BlobPart, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
