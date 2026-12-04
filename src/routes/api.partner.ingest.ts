import { createHash } from "node:crypto";
import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";

import { ingestKey, MAX_INGEST_BYTES } from "@/lib/partners/authorisation";

/**
 * Authorised match-data contribution. The database checks the authorisation, classes and fields and writes to
 * quarantine only; nothing here touches PFIE facts or learning data, and nothing is sent to any AI service.
 */
export const Route = createFileRoute("/api/partner/ingest")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const reply = (body: object, status: number) => Response.json(body, { status });
        const key = ingestKey(request.headers.get("authorization"));
        if (!key) return reply({ ok: false, error: "unauthorised" }, 401);
        if (Number(request.headers.get("content-length") ?? 0) > MAX_INGEST_BYTES)
          return reply({ ok: false, error: "too_large" }, 413);
        const text = await request.text();
        if (Buffer.byteLength(text) > MAX_INGEST_BYTES)
          return reply({ ok: false, error: "too_large" }, 413);
        let records: unknown;
        try {
          records = (JSON.parse(text) as { records?: unknown }).records;
        } catch {
          return reply({ ok: false, error: "invalid_json" }, 400);
        }
        if (!Array.isArray(records)) return reply({ ok: false, error: "records_required" }, 400);
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data, error } = await (supabaseAdmin as unknown as SupabaseClient).rpc(
          "partner_ingest",
          {
            p_key_hash: createHash("sha256").update(key).digest("hex"),
            p_records: records,
          },
        );
        if (error) return reply({ ok: false, error: "ingest_failed" }, 500);
        const result = data as { ok: boolean; error?: string };
        const status = result.ok
          ? 200
          : result.error === "unauthorised"
            ? 401
            : result.error === "rate_limited"
              ? 429
              : 403;
        return reply(result, status);
      },
    },
  },
});
