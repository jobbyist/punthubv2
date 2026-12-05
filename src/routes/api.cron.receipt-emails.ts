import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";

/** Retries receipt emails that did not go out when the payment arrived. pg_cron: every 10 minutes. */
export const Route = createFileRoute("/api/cron/receipt-emails")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { checkCronAuth } = await import("@/lib/cron-auth.server");
        const denied = checkCronAuth(request);
        if (denied) return denied;
        try {
          const { sendReceiptEmails } = await import("@/lib/receipts/send.server");
          return Response.json({ ok: true, ...(await sendReceiptEmails(20)) });
        } catch (err) {
          console.error("receipt-emails failed", err);
          return Response.json({ ok: false }, { status: 500 });
        }
      },
    },
  },
});
