import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";

/**
 * PayFast Instant Transaction Notification. Credits are granted only after all four PayFast checks pass:
 * source address, signature, the server-to-server postback and an exact amount match. A repeat ITN grants nothing.
 */
/** Best effort: the payment is already recorded, and the receipt-emails job retries anything left. */
async function sendReceiptsNow() {
  try {
    const { sendReceiptEmails } = await import("@/lib/receipts/send.server");
    await sendReceiptEmails(3);
  } catch (err) {
    console.error("receipt email after itn failed", err);
  }
}

export const Route = createFileRoute("/api/payfast/itn")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const pf = await import("@/lib/payfast.server");
        const cfg = pf.payfastConfig();
        if (!cfg) return new Response("not configured", { status: 503 });

        // On Vercel the edge overwrites x-real-ip / x-forwarded-for with the connecting address, so a client cannot
        // spoof them. This check is only the first guard: signature, PayFast's postback and the exact amount follow.
        // If the app ever runs behind another proxy, it must overwrite these headers too (docs/payments.md).
        const ip =
          request.headers.get("x-real-ip") ??
          request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
        if (!(await pf.isPayfastSource(ip, cfg.sandbox))) {
          console.error("payfast itn from unknown source", ip);
          return new Response("forbidden", { status: 403 });
        }

        const body = await request.text();
        const itn = pf.checkItn(body, cfg);
        if (!itn.ok || !itn.orderId || itn.amountCents == null) {
          console.error("payfast itn refused", itn.reason);
          return new Response("invalid", { status: 400 });
        }

        const param = pf.pfItnParamString(body);
        let valid = false;
        try {
          const res = await fetch(pf.payfastValidateUrl(cfg.sandbox), {
            method: "POST",
            headers: { "content-type": "application/x-www-form-urlencoded" },
            body: param,
          });
          valid = (await res.text()).trim() === "VALID";
        } catch (err) {
          console.error("payfast validate failed", err);
          return new Response("retry", { status: 503 });
        }
        if (!valid) return new Response("invalid", { status: 400 });

        const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
        if (itn.kind === "pro") {
          // Puntr Pro subscription: each COMPLETE is one paid month; FAILED is a failed renewal; CANCELLED ends
          // renewals. Access always runs to the end of the paid period (see the Pro migration).
          const rpc = db.rpc.bind(db) as unknown as (
            fn: string,
            args: object,
          ) => Promise<{ data: unknown; error: { message: string } | null }>;
          const { data, error } =
            itn.status === "COMPLETE"
              ? await rpc("grant_pro_payment", {
                  p_sub: itn.orderId,
                  p_pf_payment_id: itn.pfPaymentId ?? "",
                  p_token: itn.token ?? "",
                  p_amount_cents: itn.amountCents,
                })
              : itn.status === "FAILED" || itn.status === "CANCELLED"
                ? await rpc("set_pro_subscription_status", {
                    p_sub: itn.orderId,
                    p_status: itn.status === "FAILED" ? "past_due" : "cancelled",
                  })
                : { data: "ignored", error: null };
          if (error) {
            console.error("pro itn failed", error.message);
            return new Response("retry", { status: 500 });
          }
          if (data === "amount_mismatch" || data === "not_found") {
            console.error("pro itn rejected", String(data), itn.orderId);
            return new Response("rejected", { status: 500 });
          }
          if (itn.status === "COMPLETE") await sendReceiptsNow();
          return new Response("ok", { status: 200 });
        }
        if (itn.status === "COMPLETE") {
          const { data, error } = await db.rpc(
            "grant_credit_purchase" as never,
            {
              p_order: itn.orderId,
              p_pf_payment_id: itn.pfPaymentId ?? "",
              p_amount_cents: itn.amountCents,
            } as never,
          );
          if (error) {
            console.error("grant_credit_purchase failed", error.message);
            return new Response("retry", { status: 500 });
          }
          if (data === "amount_mismatch" || data === "not_found") {
            // PayFast took money we could not match to an order: surface it and let PayFast retry.
            console.error("payfast itn rejected", String(data), itn.orderId);
            return new Response("rejected", { status: 500 });
          }
        } else if (itn.status === "FAILED" || itn.status === "CANCELLED") {
          const { error } = await (
            db as never as {
              from: (t: string) => {
                update: (v: object) => {
                  eq: (
                    c: string,
                    v: string,
                  ) => {
                    eq: (c: string, v: string) => Promise<{ error: { message: string } | null }>;
                  };
                };
              };
            }
          )
            .from("payment_orders")
            .update({ status: itn.status === "FAILED" ? "failed" : "cancelled" })
            .eq("id", itn.orderId)
            .eq("status", "pending");
          if (error) {
            console.error("payment_orders status update failed", error.message);
            return new Response("retry", { status: 500 });
          }
        }
        if (itn.status === "COMPLETE" && itn.kind === "topup" && itn.token) {
          // Auto top-up set-up: keep the card token so later top-ups can be charged (see docs/payments.md).
          const { error } = await db.rpc(
            "auto_topup_store_token" as never,
            { p_order: itn.orderId, p_token: itn.token } as never,
          );
          if (error) {
            console.error("auto_topup_store_token failed", error.message);
            return new Response("retry", { status: 500 });
          }
        }
        if (itn.status === "COMPLETE") await sendReceiptsNow();
        return new Response("ok", { status: 200 });
      },
    },
  },
});
