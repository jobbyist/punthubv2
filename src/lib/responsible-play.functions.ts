import { createServerFn } from "@tanstack/react-start";
import {
  requireSupabaseAuth,
  requireResponsiblePlayIdentity,
} from "@/integrations/supabase/auth-middleware";
import { DOCUMENT_FOLDERS } from "@/lib/internal-documents";

type Ctx = { supabase: any; userId: string; claims: Record<string, unknown> };
type Result = { ok: true; id?: string } | { ok: false; message: string };
const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const adminDb = async (ctx: Ctx) => {
  const { data } = await ctx.supabase.rpc("is_admin");
  if (data !== true) return null;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
};

export const startResponsiblePlayRestriction = createServerFn({ method: "POST" })
  .middleware([requireResponsiblePlayIdentity])
  .validator((v: unknown) => {
    const x = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
    const kind =
      x.kind === "self_exclusion"
        ? "self_exclusion"
        : x.kind === "take_a_break"
          ? "take_a_break"
          : "";
    const duration = Number(x.duration);
    if (!kind || !Number.isInteger(duration)) throw new Error("Invalid restriction request.");
    return { kind, duration };
  })
  .handler(async ({ data, context }): Promise<Result> => {
    const { data: id, error } = await (context.supabase as any).rpc(
      "start_responsible_play_restriction",
      { p_kind: data.kind, p_duration: data.duration },
    );
    if (error)
      return {
        ok: false,
        message: error.message.includes("restriction_already_active")
          ? "An active restriction already exists."
          : "Could not activate the restriction. Please contact support.",
      };
    return { ok: true, id: String(id) };
  });

export const requestResponsiblePlayReinstatement = createServerFn({ method: "POST" })
  .middleware([requireResponsiblePlayIdentity])
  .handler(async ({ context }): Promise<Result> => {
    const { data: id, error } = await (context.supabase as any).rpc(
      "request_responsible_play_reinstatement",
    );
    if (error)
      return {
        ok: false,
        message: "A reinstatement request is only available after the restriction period ends.",
      };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin
      .from("responsible_play_restrictions")
      .update({
        status: "reinstatement_requested",
        reinstatement_requested_at: new Date().toISOString(),
      })
      .eq("id", id);
    const { notifySupportOnce } = await import("@/lib/support-notify.server");
    await notifySupportOnce({
      event: "responsible_play_reinstatement",
      key: `rp-reinstate:${id}`,
      subject: "Puntr Responsible Play reinstatement request",
      rows: [
        ["Member ID", context.userId],
        ["Request ID", String(id)],
      ],
    });
    return { ok: true, id: String(id) };
  });

export const submitCounsellingRequest = createServerFn({ method: "POST" })
  .middleware([requireResponsiblePlayIdentity])
  .validator((v: unknown) => {
    const x = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
    const preferredName = text(x.preferredName, 80),
      contactDetail = text(x.contactDetail, 160),
      message = text(x.message, 500);
    const contactMethod = x.contactMethod,
      preferredTime = x.preferredTime;
    if (
      preferredName.length < 2 ||
      contactDetail.length < 5 ||
      !["email", "phone", "whatsapp"].includes(String(contactMethod)) ||
      !["morning", "afternoon", "evening", "any"].includes(String(preferredTime)) ||
      x.consent !== true
    )
      throw new Error("Please complete the required fields and consent.");
    return {
      preferredName,
      contactDetail,
      message,
      contactMethod: String(contactMethod),
      preferredTime: String(preferredTime),
    };
  })
  .handler(async ({ data, context }): Promise<Result> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("responsible_play_counselling_requests")
      .insert({
        user_id: context.userId,
        preferred_name: data.preferredName,
        contact_detail: data.contactDetail,
        contact_method: data.contactMethod,
        preferred_time: data.preferredTime,
        message: data.message || null,
      })
      .select("id")
      .single();
    if (error || !row)
      return {
        ok: false,
        message: "Your request could not be submitted. Please use the helpline on this page.",
      };
    const { notifySupportOnce } = await import("@/lib/support-notify.server");
    await notifySupportOnce({
      event: "responsible_play_counselling",
      key: `rp-counselling:${row.id}`,
      subject: "Puntr counselling / referral request",
      rows: [
        ["Request ID", row.id],
        ["Preferred name", data.preferredName],
        ["Contact", data.contactDetail],
        ["Contact method", data.contactMethod],
        ["Preferred time", data.preferredTime],
        ["Message", data.message || "Not provided"],
      ],
    });
    return { ok: true, id: row.id };
  });

export const adminResponsiblePlayOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await adminDb(context as Ctx);
    if (!db) return null;
    const [restrictions, counselling] = await Promise.all([
      db
        .from("responsible_play_restrictions")
        .select(
          "id,user_id,kind,status,started_at,ends_at,reinstatement_requested_at,reviewed_at,reviewed_by",
        )
        .order("created_at", { ascending: false })
        .limit(300),
      db
        .from("responsible_play_counselling_requests")
        .select(
          "id,user_id,preferred_name,contact_detail,contact_method,preferred_time,message,status,created_at",
        )
        .order("created_at", { ascending: false })
        .limit(300),
    ]);
    if (restrictions.error || counselling.error)
      throw new Error("Responsible Play records unavailable.");
    return { restrictions: restrictions.data ?? [], counselling: counselling.data ?? [] };
  });

export const adminReviewResponsiblePlayReinstatement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) => {
    const x = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
    if (
      typeof x.id !== "string" ||
      !/^[0-9a-f-]{36}$/i.test(x.id) ||
      typeof x.approve !== "boolean"
    )
      throw new Error("Invalid review.");
    return { id: x.id, approve: x.approve };
  })
  .handler(async ({ data, context }): Promise<Result> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc(
      "admin_review_responsible_play" as any,
      { p_request_id: data.id, p_approve: data.approve, p_admin_id: context.userId } as any,
    );
    if (error)
      return {
        ok: false,
        message:
          error.message === "restriction_period_active"
            ? "The restriction period has not ended."
            : "Could not complete the reinstatement review.",
      };
    return { ok: true };
  });

export const adminInternalDocumentsList = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await adminDb(context as Ctx);
    if (!db) return null;
    const bucket = db.storage.from("puntr-internal-documents");
    const perFolder = await Promise.all(
      DOCUMENT_FOLDERS.map(async ({ id }) => {
        const { data, error } = await bucket.list(id, {
          limit: 500,
          sortBy: { column: "name", order: "asc" },
        });
        if (error) throw new Error("Internal documents unavailable.");
        return Promise.all(
          ((data ?? []) as any[])
            .filter((x) => x.id)
            .map(async (x) => {
              const path = `${id}/${x.name}`;
              const { data: signed } = await bucket.createSignedUrl(path, 300, {
                download: x.name,
              });
              return {
                folder: id as string,
                path,
                file: x.name as string,
                createdAt: (x.created_at ?? null) as string | null,
                size: (x.metadata?.size ?? null) as number | null,
                url: (signed?.signedUrl ?? null) as string | null,
              };
            }),
        );
      }),
    );
    return perFolder.flat();
  });
export const adminDeleteInternalDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) => {
    const x = (v && typeof v === "object" ? v : {}) as any;
    if (typeof x.name !== "string" || x.name.length > 240 || x.name.includes(".."))
      throw new Error("Invalid path");
    return { name: x.name };
  })
  .handler(async ({ data, context }): Promise<Result> => {
    const db = await adminDb(context as Ctx);
    if (!db) return { ok: false, message: "Admin only." };
    const { error } = await db.storage.from("puntr-internal-documents").remove([data.name]);
    return error ? { ok: false, message: "Delete failed." } : { ok: true };
  });
