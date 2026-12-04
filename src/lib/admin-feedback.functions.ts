import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const escHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

type Ctx = { supabase: SupabaseClient; userId: string };
type Status = "new" | "under_review" | "in_progress" | "resolved" | "closed";
type Priority = "low" | "normal" | "high" | "urgent";
type RoadmapStatus = "under_review" | "planned" | "in_progress" | "shipped" | "declined";

async function adminDb(context: Ctx) {
  const { data, error } = await context.supabase.rpc("is_admin");
  if (error) throw new Error("Unable to verify administrator permissions");
  if (data !== true) return null;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // These operational tables are introduced by the migration in this PR; generated Supabase types are refreshed after deployment.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return supabaseAdmin as any;
}

const uuid = (v: unknown) => (typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v) ? v : null);

export interface FeedbackItem {
  id: string;
  form: string;
  category: string;
  subject: string;
  name: string | null;
  email: string | null;
  message: string | null;
  meta: Record<string, string>;
  status: Status;
  priority: Priority;
  assignedTo: string | null;
  resolutionNote: string | null;
  createdAt: string;
  updatedAt: string;
  updates: {
    id: string;
    eventType: string;
    oldValue: string | null;
    newValue: string | null;
    publicMessage: string | null;
    internalNote: string | null;
    createdAt: string;
  }[];
}
export interface FeedbackOverview {
  items: FeedbackItem[];
  metrics: {
    total: number;
    open: number;
    urgent: number;
    bugs: number;
    abuse: number;
    featureRequests: number;
    resolved: number;
  };
  insights: {
    averageRating: number | null;
    ratedCount: number;
    categories: { name: string; count: number }[];
    hotspots: { name: string; count: number }[];
    last30Days: number;
    previous30Days: number;
  };
  staff: { id: string; username: string }[];
  roadmap: {
    id: string;
    submissionId: string;
    title: string;
    description: string;
    status: RoadmapStatus;
    priority: Priority;
    impactScore: number;
    publicUpdate: string | null;
    createdAt: string;
  }[];
}

export const adminFeedbackOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<FeedbackOverview | null> => {
    const db = await adminDb(context as Ctx);
    if (!db) return null;
    const [submissions, staff, roadmap] = await Promise.all([
      db
        .from("form_submissions")
        .select(
          "id,form,name,email,message,meta,status,priority,assigned_to,resolution_note,created_at,updated_at",
        )
        .order("created_at", { ascending: false })
        .limit(500),
      db
        .from("profiles")
        .select("id,username")
        .eq("role", "admin")
        .eq("is_banned", false)
        .order("username"),
      db
        .from("feedback_roadmap_items")
        .select(
          "id,submission_id,title,description,status,priority,impact_score,public_update,created_at",
        )
        .order("updated_at", { ascending: false })
        .limit(300),
    ]);
    if (submissions.error) throw submissions.error;
    if (staff.error) throw staff.error;
    if (roadmap.error) throw roadmap.error;
    const submissionRows = submissions.data ?? [];
    const submissionIds = submissionRows.map((r) => r.id);
    const { data: updateRows, error: updateError } = submissionIds.length
      ? await db
          .from("feedback_updates")
          .select(
            "id,submission_id,event_type,old_value,new_value,public_message,internal_note,created_at",
          )
          .in("submission_id", submissionIds)
          .order("created_at", { ascending: true })
      : { data: [], error: null };
    if (updateError) throw updateError;
    const items: FeedbackItem[] = submissionRows.map((r) => {
      const meta = (r.meta && typeof r.meta === "object" ? r.meta : {}) as Record<string, string>;
      return {
        id: r.id,
        form: r.form,
        category: meta.category ?? r.form,
        subject: meta.subject ?? meta.page_or_feature ?? "Feedback submission",
        name: r.name,
        email: r.email,
        message: r.message,
        meta,
        status: r.status as Status,
        priority: r.priority as Priority,
        assignedTo: r.assigned_to,
        resolutionNote: r.resolution_note,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
        updates: (updateRows ?? [])
          .filter((u) => u.submission_id === r.id)
          .map((u) => ({
            id: u.id,
            eventType: u.event_type,
            oldValue: u.old_value,
            newValue: u.new_value,
            publicMessage: u.public_message,
            internalNote: u.internal_note,
            createdAt: u.created_at,
          })),
      };
    });
    const count = (fn: (i: FeedbackItem) => boolean) => items.filter(fn).length;
    const categoryCounts = new Map<string, number>();
    const hotspotCounts = new Map<string, number>();
    const ratings: number[] = [];
    const now = Date.now(),
      day = 86_400_000;
    const last30Days = count((i) => now - new Date(i.createdAt).getTime() <= 30 * day);
    const previous30Days = count((i) => {
      const age = now - new Date(i.createdAt).getTime();
      return age > 30 * day && age <= 60 * day;
    });
    for (const item of items) {
      categoryCounts.set(item.category, (categoryCounts.get(item.category) ?? 0) + 1);
      const area = item.meta["page_or_feature"];
      if (area && area !== "Not specified")
        hotspotCounts.set(area, (hotspotCounts.get(area) ?? 0) + 1);
      const rating = Number(item.meta["rating"]);
      if (Number.isFinite(rating) && rating >= 1 && rating <= 5) ratings.push(rating);
    }
    const top = (map: Map<string, number>) =>
      [...map.entries()]
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 8);
    return {
      items,
      metrics: {
        total: items.length,
        open: count((i) => !["resolved", "closed"].includes(i.status)),
        urgent: count((i) => i.priority === "urgent"),
        bugs: count((i) => i.category === "bug"),
        abuse: count((i) => i.category === "abuse"),
        featureRequests: count((i) => i.category === "feature"),
        resolved: count((i) => i.status === "resolved"),
      },
      insights: {
        averageRating: ratings.length
          ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10
          : null,
        ratedCount: ratings.length,
        categories: top(categoryCounts),
        hotspots: top(hotspotCounts),
        last30Days,
        previous30Days,
      },
      staff: (staff.data ?? []).map((p) => ({ id: p.id, username: p.username })),
      roadmap: (roadmap.data ?? []).map((r) => ({
        id: r.id,
        submissionId: r.submission_id,
        title: r.title,
        description: r.description,
        status: r.status as RoadmapStatus,
        priority: r.priority as Priority,
        impactScore: r.impact_score,
        publicUpdate: r.public_update,
        createdAt: r.created_at,
      })),
    };
  });

const updateInput = (input: unknown) => {
  const o = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const id = uuid(o.id);
  if (!id) throw new Error("Invalid submission id");
  const statuses: Status[] = ["new", "under_review", "in_progress", "resolved", "closed"];
  const priorities: Priority[] = ["low", "normal", "high", "urgent"];
  if (o.status !== undefined && !statuses.includes(o.status as Status))
    throw new Error("Invalid status");
  if (o.priority !== undefined && !priorities.includes(o.priority as Priority))
    throw new Error("Invalid priority");
  if (o.assignedTo !== undefined && o.assignedTo !== null && !uuid(o.assignedTo))
    throw new Error("Invalid assignee");
  const publicMessage =
    typeof o.publicMessage === "string" ? o.publicMessage.trim().slice(0, 1200) : "";
  const internalNote =
    typeof o.internalNote === "string" ? o.internalNote.trim().slice(0, 2000) : "";
  const resolutionNote =
    typeof o.resolutionNote === "string" ? o.resolutionNote.trim().slice(0, 2000) : "";
  return {
    id,
    status: o.status as Status | undefined,
    priority: o.priority as Priority | undefined,
    assignedTo: o.assignedTo as string | null | undefined,
    publicMessage,
    internalNote,
    resolutionNote,
    notifyUser: o.notifyUser === true,
  };
};

export const adminUpdateFeedback = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(updateInput)
  .handler(async ({ data, context }) => {
    const db = await adminDb(context as Ctx);
    if (!db) return { ok: false as const, code: "forbidden" as const };
    const { data: before, error: readError } = await db
      .from("form_submissions")
      .select("id,status,priority,assigned_to,email,form,name,meta")
      .eq("id", data.id)
      .maybeSingle();
    if (readError || !before) return { ok: false as const, code: "not_found" as const };
    if (data.assignedTo) {
      const { data: assignee } = await db
        .from("profiles")
        .select("id")
        .eq("id", data.assignedTo)
        .eq("role", "admin")
        .eq("is_banned", false)
        .maybeSingle();
      if (!assignee) return { ok: false as const, code: "invalid_assignee" as const };
    }
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (data.status !== undefined) patch.status = data.status;
    if (data.priority !== undefined) patch.priority = data.priority;
    if (data.assignedTo !== undefined) patch.assigned_to = data.assignedTo;
    if (data.resolutionNote) patch.resolution_note = data.resolutionNote;
    const { error } = await db.from("form_submissions").update(patch).eq("id", data.id);
    if (error) throw error;
    const events: Array<{
      event_type: string;
      old_value: string | null;
      new_value: string | null;
    }> = [];
    if (data.status !== undefined && data.status !== before.status)
      events.push({
        event_type: "status_changed",
        old_value: before.status,
        new_value: data.status,
      });
    if (data.priority !== undefined && data.priority !== before.priority)
      events.push({
        event_type: "priority_changed",
        old_value: before.priority,
        new_value: data.priority,
      });
    if (data.assignedTo !== undefined && data.assignedTo !== before.assigned_to)
      events.push({
        event_type: "assigned",
        old_value: before.assigned_to,
        new_value: data.assignedTo,
      });
    if (data.internalNote)
      events.push({ event_type: "note_added", old_value: null, new_value: "internal" });
    if (data.publicMessage || data.resolutionNote)
      events.push({ event_type: "note_added", old_value: null, new_value: "public" });
    if (events.length) {
      const { error: logError } = await db.from("feedback_updates").insert(
        events.map((e) => ({
          ...e,
          submission_id: data.id,
          actor_id: (context as Ctx).userId,
          public_message:
            e.event_type === "note_added"
              ? data.publicMessage || data.resolutionNote || null
              : null,
          internal_note: e.event_type === "note_added" ? data.internalNote || null : null,
          notify_user: data.notifyUser,
        })),
      );
      if (logError) throw logError;
    }
    const meta = (before.meta && typeof before.meta === "object" ? before.meta : {}) as Record<
      string,
      string
    >;
    if (meta.category === "feature") {
      await db
        .from("feedback_roadmap_items")
        .update({
          priority: data.priority ?? before.priority,
          ...(data.status === "in_progress" ? { status: "in_progress" } : {}),
          ...(data.status === "resolved" ? { status: "shipped" } : {}),
          ...(data.status === "closed" ? { status: "declined" } : {}),
          ...(data.publicMessage ? { public_update: data.publicMessage } : {}),
          updated_at: new Date().toISOString(),
        })
        .eq("submission_id", data.id);
    }
    const followUpAllowed = meta["follow_up_requested"] === "yes" || meta["contact_ok"] === "yes";
    if (data.notifyUser && before.email && followUpAllowed) {
      try {
        const { sendViaResend } = await import("@/lib/email/resend.server");
        const status = data.status ?? before.status;
        const body =
          data.publicMessage ||
          data.resolutionNote ||
          "The Puntr team has updated your feedback submission.";
        await sendViaResend(
          {
            to: [before.email],
            reply_to: "support@puntr.co.za",
            subject: "Update on your Puntr feedback submission",
            text: `Hi ${before.name ?? "there"},\n\nThere is an update to your Puntr submission (${String(meta.subject ?? meta.category ?? before.form)}).\n\nStatus: ${status.replaceAll("_", " ")}\n\n${body}\n\nYou can review your submissions from your Puntr account.\n\nPuntr Support`,
            html: `<div style="font-family:Arial,sans-serif;color:#111;line-height:1.6"><h2>Puntr feedback update</h2><p>Hi ${escHtml(before.name ?? "there")},</p><p>There is an update to your submission.</p><p><b>Status:</b> ${status.replaceAll("_", " ")}</p><p>${body.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")}</p><p>Sign in to Puntr to review your feedback history.</p></div>`,
          },
          { emailKey: "feedback_update" },
        );
      } catch (e) {
        console.error("feedback user notification failed", e);
      }
    }
    await db
      .from("admin_actions")
      .insert({
        action: "feedback_updated",
        target: data.id,
        detail: {
          status: data.status ?? before.status,
          priority: data.priority ?? before.priority,
          notify_user: data.notifyUser,
        },
      });
    return { ok: true as const };
  });

const roadmapInput = (input: unknown) => {
  const o = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const id = uuid(o.id);
  if (!id) throw new Error("Invalid roadmap item");
  const statuses: RoadmapStatus[] = [
    "under_review",
    "planned",
    "in_progress",
    "shipped",
    "declined",
  ];
  const priorities: Priority[] = ["low", "normal", "high", "urgent"];
  if (o.status !== undefined && !statuses.includes(o.status as RoadmapStatus))
    throw new Error("Invalid roadmap status");
  if (o.priority !== undefined && !priorities.includes(o.priority as Priority))
    throw new Error("Invalid priority");
  const score = Number(o.impactScore);
  if (o.impactScore !== undefined && (!Number.isInteger(score) || score < 1 || score > 5))
    throw new Error("Invalid impact score");
  return {
    id,
    status: o.status as RoadmapStatus | undefined,
    priority: o.priority as Priority | undefined,
    impactScore: o.impactScore === undefined ? undefined : score,
    publicUpdate:
      typeof o.publicUpdate === "string" ? o.publicUpdate.trim().slice(0, 1200) : undefined,
  };
};

export const adminUpdateFeedbackRoadmap = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(roadmapInput)
  .handler(async ({ data, context }) => {
    const db = await adminDb(context as Ctx);
    if (!db) return { ok: false as const, code: "forbidden" as const };
    const patch = {
      ...(data.status ? { status: data.status } : {}),
      ...(data.priority ? { priority: data.priority } : {}),
      ...(data.impactScore ? { impact_score: data.impactScore } : {}),
      ...(data.publicUpdate !== undefined ? { public_update: data.publicUpdate } : {}),
      updated_at: new Date().toISOString(),
    };
    const { data: row, error } = await db
      .from("feedback_roadmap_items")
      .update(patch)
      .eq("id", data.id)
      .select("submission_id")
      .single();
    if (error) throw error;
    await db
      .from("feedback_updates")
      .insert({
        submission_id: row.submission_id,
        actor_id: (context as Ctx).userId,
        event_type: "roadmap_updated",
        new_value: data.status ?? "roadmap item updated",
        public_message: data.publicUpdate ?? null,
        notify_user: false,
      });
    await db
      .from("admin_actions")
      .insert({ action: "feedback_roadmap_updated", target: data.id, detail: patch });
    return { ok: true as const };
  });

export interface MyFeedbackItem {
  id: string;
  category: string;
  subject: string;
  message: string | null;
  status: string;
  priority: string;
  createdAt: string;
  updatedAt: string;
  updates: { id: string; eventType: string; publicMessage: string | null; createdAt: string }[];
}
export const myFeedbackSubmissions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<MyFeedbackItem[]> => {
    const userId = (context as Ctx).userId;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Only records bound to this verified auth subject are visible; matching a user-entered email is not sufficient.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db = supabaseAdmin as any;
    const { data, error } = await db
      .from("form_submissions")
      .select("id,form,message,meta,status,priority,created_at,updated_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw error;
    const rows = data ?? [];
    const ids = rows.map((r) => r.id);
    const { data: updates } = ids.length
      ? await db
          .from("feedback_updates")
          .select("id,submission_id,event_type,public_message,created_at")
          .in("submission_id", ids)
          .not("public_message", "is", null)
          .order("created_at", { ascending: true })
      : { data: [] };
    return rows.map((r) => {
      const meta = (r.meta && typeof r.meta === "object" ? r.meta : {}) as Record<string, string>;
      return {
        id: r.id,
        category: meta.category ?? r.form,
        subject: meta.subject ?? "Feedback submission",
        message: r.message,
        status: r.status,
        priority: r.priority,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
        updates: (updates ?? [])
          .filter((u) => u.submission_id === r.id)
          .map((u) => ({
            id: u.id,
            eventType: u.event_type,
            publicMessage: u.public_message,
            createdAt: u.created_at,
          })),
      };
    });
  });
