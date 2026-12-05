import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export interface BillingEntry {
  id: string;
  receiptNo: string;
  item: string;
  amountCents: number;
  paidAt: string;
}

type Ctx = { userId: string };

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as unknown as SupabaseClient;
}

export const getBillingHistory = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<BillingEntry[]> => {
    const { userId } = context as unknown as Ctx;
    const { data, error } = await (
      await admin()
    )
      .from("payment_receipts")
      .select("id, receipt_no, item, amount_cents, paid_at")
      .eq("user_id", userId)
      .order("paid_at", { ascending: false })
      .limit(100);
    if (error) throw new Error("billing_unavailable");
    return (data ?? []).map((r) => ({
      id: r.id as string,
      receiptNo: r.receipt_no as string,
      item: r.item as string,
      amountCents: r.amount_cents as number,
      paidAt: r.paid_at as string,
    }));
  });

/** The PDF for one of the signed-in member's own receipts, as base64. */
export const getReceiptPdf = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => {
    const id = (input as { id?: unknown } | null)?.id;
    if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) throw new Error("invalid");
    return { id };
  })
  .handler(async ({ data, context }) => {
    const { userId } = context as unknown as Ctx;
    const db = await admin();
    const { data: row } = await db
      .from("payment_receipts")
      .select("id, user_id, receipt_no, item, amount_cents, provider_ref, paid_at")
      .eq("id", data.id)
      .eq("user_id", userId)
      .maybeSingle();
    if (!row) return { ok: false as const };
    const { receiptPdf } = await import("./receipt");
    const { toReceipt } = await import("./send.server");
    const pdf = await receiptPdf(await toReceipt(db, row as never));
    return {
      ok: true as const,
      filename: `Puntr-receipt-${String(row.receipt_no)}.pdf`,
      base64: Buffer.from(pdf).toString("base64"),
    };
  });
