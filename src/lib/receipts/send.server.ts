/** Sends queued receipt emails. Claims nothing until receipt emails are switched on in app_settings. */
import type { SupabaseClient } from "@supabase/supabase-js";

import { receiptEmail, receiptPdf, type Receipt } from "./receipt";

export interface ReceiptRow {
  id: string;
  user_id: string;
  receipt_no: string;
  item: string;
  amount_cents: number;
  provider_ref: string | null;
  paid_at: string;
}

export async function toReceipt(db: SupabaseClient, row: ReceiptRow): Promise<Receipt> {
  const { data } = await db.from("profiles").select("username").eq("id", row.user_id).maybeSingle();
  return {
    receiptNo: row.receipt_no,
    item: row.item,
    amountCents: row.amount_cents,
    providerRef: row.provider_ref,
    paidAt: row.paid_at,
    buyer: data?.username ? `@${String(data.username)}` : "Puntr member",
  };
}

export async function sendReceiptEmails(limit = 10) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as unknown as SupabaseClient;
  const { data, error } = await db.rpc("claim_receipt_emails", { p_limit: limit });
  if (error) throw new Error(error.message);
  const { sendViaResend, isEmailQuotaStop, REPLY_TO } = await import("@/lib/email/resend.server");
  let sent = 0;
  let failed = 0;
  for (const row of (data ?? []) as ReceiptRow[]) {
    const set = (values: Record<string, unknown>) =>
      db.from("payment_receipts").update(values).eq("id", row.id);
    try {
      const { data: user } = await supabaseAdmin.auth.admin.getUserById(row.user_id);
      const to = user.user?.email;
      if (!to) {
        await set({ email_status: "skipped" });
        continue;
      }
      const receipt = await toReceipt(db, row);
      const pdf = Buffer.from(await receiptPdf(receipt)).toString("base64");
      const res = await sendViaResend(
        {
          to,
          ...receiptEmail(receipt),
          reply_to: REPLY_TO,
          attachments: [{ filename: `Puntr-receipt-${row.receipt_no}.pdf`, content: pdf }],
        },
        { emailKey: "purchase_receipt", provider: "resend", idempotencyKey: `receipt-${row.id}` },
      );
      if (res.ok) {
        sent++;
        await set({ email_status: "sent", emailed_at: new Date().toISOString() });
      } else {
        failed++;
        await set({ email_status: "failed" });
        if (isEmailQuotaStop(res)) break;
      }
    } catch (err) {
      failed++;
      console.error("receipt email failed", row.receipt_no, err);
      await set({ email_status: "failed" });
    }
  }
  return { sent, failed };
}
