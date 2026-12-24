import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";

const BUCKET = "puntr-internal-documents";

/**
 * Draws every guide edition that has not been filed yet and stores it in Admin > Internal documents > Commercial
 * (confidential). Called by the database when an edition is added. Earlier editions are never replaced.
 */
export const Route = createFileRoute("/api/cron/file-guides")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { checkCronAuth } = await import("@/lib/cron-auth.server");
        const denied = checkCronAuth(request);
        if (denied) return denied;
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { renderGuidePdf } = await import("@/lib/guides/guide-pdf");
          const db = supabaseAdmin as unknown as SupabaseClient;
          const { data, error } = await db
            .from("internal_guides")
            .select("id, slug, version, title, summary, dated, body")
            .is("filed_at", null)
            .limit(5);
          if (error) throw error;
          const guides = data ?? [];
          if (!guides.length) return Response.json({ ok: true, filed: [] });
          const asset = async (path: string) => {
            const r = await fetch(new URL(path, request.url));
            if (!r.ok) throw new Error(`asset ${path}: ${r.status}`);
            return new Uint8Array(await r.arrayBuffer());
          };
          const [display, regular, bold, logo] = await Promise.all([
            asset("/fonts/guide/Montserrat-ExtraBold.ttf"),
            asset("/fonts/guide/Inter-Regular.ttf"),
            asset("/fonts/guide/Inter-Bold.ttf"),
            asset("/brand/puntr-wordmark-dark.png"),
          ]);
          const filed: string[] = [];
          for (const g of guides) {
            const pdf = await renderGuidePdf(
              { ...g, date: g.dated },
              { display, regular, bold, logo },
            );
            const path = `confidential/${g.slug}_v${g.version}.pdf`;
            const up = await db.storage
              .from(BUCKET)
              .upload(path, pdf, { contentType: "application/pdf", upsert: false });
            // Already there from an earlier try: keep it and only record it.
            if (up.error && !/exists/i.test(up.error.message)) throw up.error;
            const done = await db
              .from("internal_guides")
              .update({ file_path: path, filed_at: new Date().toISOString() })
              .eq("id", g.id);
            if (done.error) throw done.error;
            filed.push(path);
          }
          return Response.json({ ok: true, filed });
        } catch (error) {
          console.error("file-guides: run failed", error);
          return Response.json({ ok: false, error: "run_failed" }, { status: 500 });
        }
      },
    },
  },
});
