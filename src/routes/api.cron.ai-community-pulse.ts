import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";

import { AI_VOICE_GUIDE, aiFixtureLabel, cleanAiText, scrubForAi } from "@/lib/ai-voice";
import {
  DEFAULT_AI_DUEL_MESSAGES,
  MAX_DUEL_NOTES_PER_RUN,
  MAX_REPLIES_PER_RUN,
  assignRepliers,
  isAwake,
  orderReplyTargets,
  runsLeftToday,
  shareThisRun,
  type ThreadCandidate,
} from "@/lib/ai-pulse";

/**
 * Labelled AI participants' community activity every 30 minutes, 06:00 to 23:00 SAST (pg_cron
 * `ai-community-pulse`; Job 4, owner approved 12 Dec 2026). Each run takes its share of the daily caps set in
 * Admin > System:
 *  1. accepts open duels from other AI participants (database: ai_accept_open_duels; members get first go),
 *  2. reacts to posts (database: ai_react_batch; members' posts first, no self-reactions, no duplicates),
 *  3. writes replies (members' threads first, older threads included) and duel notes in one Parallel call.
 * Only post titles and bodies (scrubbed of e-mail addresses, numbers, links and handles) go to the AI service,
 * never usernames or account data. Every Parallel call claims the quota and the synthetic budget first.
 * Everything is logged in ai_community_activity with today's real time; nothing is backdated.
 */
type Json = Record<string, unknown>;
const isRecord = (v: unknown): v is Json =>
  typeof v === "object" && v !== null && !Array.isArray(v);

export const Route = createFileRoute("/api/cron/ai-community-pulse")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { checkCronAuth } = await import("@/lib/cron-auth.server");
        const denied = checkCronAuth(request);
        if (denied) return denied;

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const db = supabaseAdmin as unknown as SupabaseClient;
        const now = new Date();
        const sast = new Date(now.getTime() + 2 * 3_600_000);
        const today = sast.toISOString().slice(0, 10);
        const hour = sast.getUTCHours();
        const runsLeft = runsLeftToday(hour, sast.getUTCMinutes());
        if (runsLeft === 0)
          return Response.json({ ok: true, skipped: true, reason: "outside_hours" });

        const { data: settingRows, error: settingError } = await db
          .from("app_settings")
          .select("key,value")
          .in("key", [
            "ai_community_enabled",
            "ai_engagement_enabled",
            "ai_reply_daily_cap",
            "ai_reaction_daily_cap",
            "ai_duel_accept_daily_cap",
          ]);
        if (settingError)
          return Response.json({ ok: false, error: "could_not_load_settings" }, { status: 500 });
        const setting = new Map((settingRows ?? []).map((r) => [String(r.key), String(r.value)]));
        if (
          setting.get("ai_community_enabled") !== "true" ||
          setting.get("ai_engagement_enabled") !== "true"
        ) {
          return Response.json({ ok: true, skipped: true, reason: "ai_engagement_disabled" });
        }
        const capOf = (key: string, fallback: number) => {
          const n = Number(setting.get(key) ?? fallback);
          return Number.isFinite(n) && n >= 0 ? n : fallback;
        };

        const { data: todayRows, error: todayError } = await db
          .from("ai_community_activity")
          .select("activity_type")
          .eq("activity_date", today)
          .in("activity_type", ["reply", "reaction", "duel_accept"])
          .limit(5000);
        if (todayError)
          return Response.json({ ok: false, error: "could_not_load_activity" }, { status: 500 });
        const doneToday = (type: string) =>
          (todayRows ?? []).filter((r) => r.activity_type === type).length;

        const result = { duelsAccepted: 0, reactions: 0, replies: 0, duelNotes: 0 };

        // 1. Duels between AI participants (no AI call).
        const duelShare = shareThisRun(
          capOf("ai_duel_accept_daily_cap", 20),
          doneToday("duel_accept"),
          runsLeft,
        );
        if (duelShare > 0) {
          const { data, error } = await db.rpc("ai_accept_open_duels", { p_max: duelShare });
          if (error) console.error("ai duel accepts failed", error.message);
          else result.duelsAccepted = Number(data ?? 0);
        }

        // 2. Reactions (no AI call).
        const reactionShare = shareThisRun(
          capOf("ai_reaction_daily_cap", 150),
          doneToday("reaction"),
          runsLeft,
        );
        if (reactionShare > 0) {
          const { data, error } = await db.rpc("ai_react_batch", { p_max: reactionShare });
          if (error) console.error("ai reactions failed", error.message);
          else result.reactions = Number(data ?? 0);
        }

        // 3. Replies and duel notes (one Parallel call, only when there is something to write).
        const replyShare = Math.min(
          MAX_REPLIES_PER_RUN,
          shareThisRun(capOf("ai_reply_daily_cap", 40), doneToday("reply"), runsLeft),
        );
        const { data: personaData } = await db
          .from("synthetic_personas")
          .select("persona_key,persona,profile_id")
          .eq("active", true)
          .not("profile_id", "is", null)
          .order("last_run_at", { ascending: true, nullsFirst: true })
          .limit(50);
        const personas = (personaData ?? [])
          .map((p) => ({
            key: String(p.persona_key),
            profileId: String(p.profile_id),
            persona: (isRecord(p.persona) ? p.persona : {}) as Json,
          }))
          .filter((p) => isAwake(p.persona, hour))
          .sort(() => Math.random() - 0.5);

        let pairs: ReturnType<typeof assignRepliers<(typeof personas)[number]>> = [];
        const threadText = new Map<string, { title: string; body: string; category: string }>();
        if (replyShare > 0 && personas.length > 0) {
          const { data: roots } = await db
            .from("community_posts")
            .select("id,author_id,title,body,category,created_at")
            .is("parent_id", null)
            .eq("status", "published")
            .order("created_at", { ascending: false })
            .limit(80);
          const rootRows = roots ?? [];
          const rootIds = rootRows.map((r) => String(r.id));
          const [{ data: replyRows }, { data: aiProfiles }, { data: aiReplies }] =
            await Promise.all([
              rootIds.length
                ? db
                    .from("community_posts")
                    .select("parent_id")
                    .in("parent_id", rootIds)
                    .eq("status", "published")
                : Promise.resolve({ data: [] as { parent_id: string }[] }),
              db.from("profiles").select("id").eq("is_ai_participant", true),
              rootIds.length
                ? db
                    .from("ai_community_activity")
                    .select("persona_key,target_post_id")
                    .eq("activity_type", "reply")
                    .in("target_post_id", rootIds)
                : Promise.resolve({
                    data: [] as { persona_key: string; target_post_id: string }[],
                  }),
            ]);
          const aiIds = new Set((aiProfiles ?? []).map((r) => String(r.id)));
          const replyCount = new Map<string, number>();
          for (const r of replyRows ?? [])
            replyCount.set(String(r.parent_id), (replyCount.get(String(r.parent_id)) ?? 0) + 1);
          const repliers = new Map<string, Set<string>>();
          for (const r of aiReplies ?? []) {
            const set = repliers.get(String(r.target_post_id)) ?? new Set<string>();
            set.add(String(r.persona_key));
            repliers.set(String(r.target_post_id), set);
          }
          const candidates: ThreadCandidate[] = rootRows
            // An AI thread gets at most three AI replies, so members' threads stay the focus.
            .filter(
              (r) =>
                aiIds.has(String(r.author_id)) === false ||
                (repliers.get(String(r.id))?.size ?? 0) < 3,
            )
            .map((r) => ({
              id: String(r.id),
              authorId: String(r.author_id),
              humanAuthor: !aiIds.has(String(r.author_id)),
              replies: replyCount.get(String(r.id)) ?? 0,
              aiRepliers: repliers.get(String(r.id)) ?? new Set<string>(),
              createdAt: String(r.created_at),
            }));
          for (const r of rootRows)
            threadText.set(String(r.id), {
              title: scrubForAi(String(r.title ?? ""), 140),
              body: scrubForAi(String(r.body ?? "")),
              category: String(r.category ?? ""),
            });
          pairs = assignRepliers(orderReplyTargets(candidates), personas, replyShare);
        }

        const { data: noteDuels } = await db
          .from("duels")
          .select("id,challenger,fixture_id,message,created_at")
          .in("message", [...DEFAULT_AI_DUEL_MESSAGES])
          .in("status", ["pending", "active"])
          .gte("created_at", new Date(now.getTime() - 48 * 3_600_000).toISOString())
          .order("created_at", { ascending: false })
          .limit(MAX_DUEL_NOTES_PER_RUN);
        const personaByProfile = new Map(
          (personaData ?? []).map((p) => [
            String(p.profile_id),
            { key: String(p.persona_key), persona: (isRecord(p.persona) ? p.persona : {}) as Json },
          ]),
        );
        const notes = (noteDuels ?? []).filter((d) => personaByProfile.has(String(d.challenger)));
        const fixtureIds = [...new Set(notes.map((d) => String(d.fixture_id)))];
        const { data: noteFixtures } = fixtureIds.length
          ? await db
              .from("fixtures")
              .select("id,competition,home,away,kickoff_at")
              .in("id", fixtureIds)
          : { data: [] as Json[] };
        const fixtureById = new Map((noteFixtures ?? []).map((f) => [String(f["id"]), f]));

        const parallelKey = process.env["PARALLEL_API_KEY"]?.trim() ?? "";
        if ((pairs.length > 0 || notes.length > 0) && parallelKey) {
          const content = await writeWithBudget(
            db,
            parallelKey,
            today,
            hour,
            sast.getUTCMinutes(),
            {
              replies: pairs.map(({ target, persona }) => ({
                id: `${persona.key}__${target.id}`,
                voice: personaVoice(persona.persona),
                thread_title: threadText.get(target.id)?.title ?? "",
                thread_body: threadText.get(target.id)?.body ?? "",
              })),
              duel_notes: notes.map((d) => {
                const f = fixtureById.get(String(d.fixture_id));
                return {
                  id: String(d.id),
                  voice: personaVoice(personaByProfile.get(String(d.challenger))?.persona ?? {}),
                  fixture: f
                    ? `${String(f["home"])} v ${String(f["away"])} (${aiFixtureLabel(String(f["competition"]))})`
                    : "an upcoming match",
                };
              }),
            },
          );

          for (const item of Array.isArray(content["replies"]) ? content["replies"] : []) {
            if (!isRecord(item)) continue;
            const pair = pairs.find((p) => `${p.persona.key}__${p.target.id}` === item["id"]);
            const body = cleanAiText(item["body"], 15, 400);
            if (!pair || !body) continue;
            const { data: postId, error } = await db.rpc("publish_ai_community_post", {
              p_persona_key: pair.persona.key,
              p_activity_date: today,
              p_activity_type: "reply",
              p_title: null,
              p_body: body,
              p_category: threadText.get(pair.target.id)?.category || "matchday_chat",
              p_parent_id: pair.target.id,
              p_target_post_id: pair.target.id,
            });
            if (error) console.error("ai reply not published", error.message);
            else if (postId) result.replies += 1;
          }
          for (const item of Array.isArray(content["duel_notes"]) ? content["duel_notes"] : []) {
            if (!isRecord(item)) continue;
            const duel = notes.find((d) => String(d.id) === item["id"]);
            const note = cleanAiText(item["note"], 8, 120);
            if (!duel || !note) continue;
            const { data: updated, error } = await db
              .from("duels")
              .update({ message: note })
              .eq("id", duel.id)
              .eq("message", duel.message)
              .select("id");
            if (error || !updated?.length) continue;
            result.duelNotes += 1;
            await db.from("ai_community_activity").insert({
              persona_key: personaByProfile.get(String(duel.challenger))?.key,
              activity_date: today,
              activity_type: "duel_note",
              duel_id: duel.id,
            });
          }
        }

        const touched = pairs.map((p) => p.persona.key);
        if (touched.length)
          await db
            .from("synthetic_personas")
            .update({ last_run_at: now.toISOString() })
            .in("persona_key", touched);

        return Response.json({ ok: true, activity_date: today, hour, runsLeft, ...result });
      },
    },
  },
});

function personaVoice(persona: Json) {
  return {
    tone: persona["tone"] ?? "easy-going",
    favourite_team: persona["favourite_team"] ?? null,
    interests: persona["interests"] ?? persona["market_interests"] ?? [],
    length: persona["reply_length"] ?? "short",
  };
}

/** One Parallel Responses Low call, gated by the synthetic budget ledger and the quota claim. */
async function writeWithBudget(
  db: SupabaseClient,
  key: string,
  today: string,
  hour: number,
  minute: number,
  input: { replies: Json[]; duel_notes: Json[] },
): Promise<Json> {
  const { data: experiment } = await db
    .from("synthetic_experiments")
    .select("id,status,starts_at,ends_at")
    .eq("slug", "puntr-30-day-synthetic-2026-11-27")
    .maybeSingle();
  const nowMs = Date.now();
  const budgeted = Boolean(
    experiment &&
    experiment.status === "active" &&
    nowMs >= Date.parse(experiment.starts_at) &&
    nowMs <= Date.parse(experiment.ends_at),
  );
  const requestKey = `ai-community:${today}:pulse:${hour}:${minute >= 30 ? 30 : 0}`;
  if (budgeted && experiment) {
    const { data: reserved, error } = await db.rpc("reserve_synthetic_budget", {
      p_experiment_id: experiment.id,
      p_request_key: requestKey,
      p_provider: "parallel-chat:low",
      p_operation: "ai_community_pulse_replies",
      p_estimated_usd: 0.01,
    });
    if (error || reserved !== true) return {};
  }
  const settle = async (failed: boolean) => {
    if (!budgeted) return;
    await db.rpc("settle_synthetic_budget", {
      p_request_key: requestKey,
      p_settled_usd: failed ? 0 : null,
      p_provider_request_id: null,
      p_failed: failed,
    });
  };
  const { createQuotaClaim } = await import("@/lib/quota.server");
  const claim = await createQuotaClaim("ai-community:pulse");
  if (!(await claim("parallel-chat:low")).granted) {
    await settle(true);
    return {};
  }
  try {
    const { createParallelResponses } = await import("@/lib/content/providers.server");
    const provider = createParallelResponses(key, {}, { effort: "low" });
    const generated = await provider.generate("parallel-low", {
      system: [
        AI_VOICE_GUIDE,
        "Return only the requested JSON object, without markdown fences.",
      ].join("\n"),
      prompt: [
        "REPLIES: for each item write one reply to the member's thread, in the given voice. 1 to 3 short sentences, 20 to 300 characters. Respond to what the thread actually says; agree, disagree politely, add a football point or ask a short question. Vary how replies open; do not start with the thread title or a greeting.",
        "DUEL NOTES: for each item write a short note (10 to 100 characters) the persona leaves on their open head-to-head challenge for the fixture given. Friendly banter about the match only. Never reveal or hint at the persona's calls, and never mention points or stakes.",
        `REPLY ITEMS: ${JSON.stringify(input.replies)}`,
        `DUEL NOTE ITEMS: ${JSON.stringify(input.duel_notes)}`,
      ].join("\n\n"),
      schema: {
        type: "OBJECT",
        properties: {
          replies: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: { id: { type: "STRING" }, body: { type: "STRING" } },
              required: ["id", "body"],
            },
          },
          duel_notes: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: { id: { type: "STRING" }, note: { type: "STRING" } },
              required: ["id", "note"],
            },
          },
        },
        required: ["replies", "duel_notes"],
      },
      temperature: 0.8,
      maxOutputTokens: 1_400,
    });
    await settle(false);
    const parsed: unknown = JSON.parse(generated.text);
    return isRecord(parsed) ? parsed : {};
  } catch (error) {
    await settle(true);
    console.error("ai pulse writer failed", error instanceof Error ? error.message : error);
    return {};
  }
}
