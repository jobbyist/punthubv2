import { supabase } from "@/integrations/supabase/client";

/** Advanced tipster analytics and the public Pro badge (migration 20261204210000). */
export interface BreakdownRow {
  dim: "market" | "sport" | "odds";
  key: string;
  settled: number;
  wins: number;
  units: number;
  roi: number;
}
export type Breakdown =
  | { locked: true; price: number | null; balance: number }
  | { locked: false; pro: boolean; charged: number; balance: number; rows: BreakdownRow[] };

type Rpc = (
  fn: string,
  args: object,
) => Promise<{ data: unknown; error: { message: string } | null }>;
const rpc: Rpc = (fn, args) => (supabase.rpc.bind(supabase) as unknown as Rpc)(fn, args);

export async function fetchBreakdown(tipsterId: string, unlock = false): Promise<Breakdown> {
  const { data, error } = await rpc("tipster_breakdown", {
    p_tipster: tipsterId,
    p_unlock: unlock,
  });
  if (error) throw new Error(error.message);
  return data as Breakdown;
}

/** False on any error, so a profile never fails because of the badge. */
export async function fetchProBadge(userId: string): Promise<boolean> {
  const { data, error } = await rpc("public_pro_badge", { p_user: userId });
  return !error && data === true;
}
