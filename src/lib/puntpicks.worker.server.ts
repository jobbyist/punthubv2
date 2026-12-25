/**
 * PuntPicks background worker. A run is queued by runPuntPicks and drafted here, so the member can leave the page:
 * Deep research takes a minute or more a fixture. Fixtures are drafted in parallel, each stored as an invisible
 * 'pending' draft; when all are in, puntpicks_deliver_as takes the credits and opens them in one transaction
 * (idempotent per draft, so a retry never charges twice). A failed run costs nothing. The member gets a bell
 * notification when the picks are ready, or when they could not be drafted.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { onCloudflare } from "@/lib/client-ip";
import {
  buildDraft,
  puntPicksErrorKey,
  settingNumber,
  PUNTPICKS_DEFAULTS,
  PUNTPICKS_SETTING_KEYS,
  type PuntPicksTier,
} from "@/lib/puntpicks";
import {
  admin,
  cachedResearch,
  freshResearch,
  modelFor,
  sastDayStart,
} from "@/lib/puntpicks.server";

/** Stop starting new work this long after a worker begins; whatever is left is picked up on the next tick. */
const WORKER_BUDGET_MS = 240_000;
/** A 'drafting' run untouched for this long is treated as abandoned and may be claimed again. */
const STALE_MS = 270_000;

/**
 * Fire-and-forget start for one run. The minute-by-minute cron is the backstop if this never lands.
 * Not on Cloudflare: there a request ends when its caller stops waiting, so the nudged run would be claimed and then
 * cut off. The cron, which runs every minute and has time to finish, starts the run instead.
 */
export async function nudgePuntPicksWorker(runId: string): Promise<void> {
  if (onCloudflare()) return;
  const secret = process.env["CRON_SECRET"];
  const configured = process.env["PUBLIC_SITE_URL"] ?? process.env["VITE_SITE_URL"] ?? "";
  // The secret is only ever sent to Puntr's own hosts, whatever the environment says.
  const base = /^https:\/\/([a-z0-9-]+\.)*(puntr\.co\.za|vercel\.app)(\/|$)/i.test(configured)
    ? configured
    : "https://puntr.co.za";
  if (!secret) return;
  try {
    await Promise.race([
      fetch(
        `${base.replace(/\/$/, "")}/api/cron/puntpicks-worker?run=${encodeURIComponent(runId)}`,
        {
          headers: { authorization: `Bearer ${secret}` },
        },
      ).catch(() => null),
      new Promise((resolve) => setTimeout(resolve, 1500)),
    ]);
  } catch {
    /* the cron picks it up */
  }
}

async function notifyMember(db: SupabaseClient, userId: string, ok: boolean, drafted: number) {
  await db.from("notifications").insert({
    title: ok ? "Your PuntPicks drafts are ready" : "PuntPicks could not draft your picks",
    message: ok
      ? `${drafted} draft${drafted === 1 ? "" : "s"} ready to review. Nothing is placed until you lock a pick.`
      : "Something went wrong while drafting. You were not charged. You can try again.",
    category: "PuntPicks",
    target_url: "/puntpicks",
    recipient_id: userId,
  });
}

type RunRow = {
  id: string;
  user_id: string;
  tier: PuntPicksTier;
  fixture_ids: string[];
  status: string;
};

/** Claims one queued or abandoned run (atomically) and drafts it. Returns the run id handled, or null. */
export async function processPuntPicksRun(
  db: SupabaseClient,
  onlyRunId?: string,
): Promise<string | null> {
  const started = Date.now();
  const staleBefore = new Date(started - STALE_MS).toISOString();
  let query = db
    .from("puntpicks_runs")
    .select("id")
    .or(`status.eq.queued,and(status.eq.drafting,updated_at.lt.${staleBefore})`)
    .order("created_at", { ascending: true })
    .limit(1);
  if (onlyRunId) query = query.eq("id", onlyRunId);
  const { data: next } = await query.maybeSingle();
  if (!next) return null;
  // Atomic claim: only one worker flips it.
  const { data: claimed } = await db
    .from("puntpicks_runs")
    .update({
      status: "drafting",
      updated_at: new Date().toISOString(),
      started_at: new Date().toISOString(),
    })
    .eq("id", next.id)
    .or(`status.eq.queued,and(status.eq.drafting,updated_at.lt.${staleBefore})`)
    .select("id, user_id, tier, fixture_ids, status")
    .maybeSingle();
  if (!claimed) return null;
  const run = claimed as unknown as RunRow;
  const fail = async (code: string) => {
    await db
      .from("puntpicks_runs")
      .update({ status: "failed", error_code: code, updated_at: new Date().toISOString() })
      .eq("id", run.id);
    await notifyMember(db, run.user_id, false, 0);
  };

  try {
    const now = new Date();
    const { data: settingRows } = await db
      .from("app_settings")
      .select("key,value")
      .in("key", [PUNTPICKS_SETTING_KEYS.dailyDeepResearches]);
    const dailyDeep = settingNumber(
      (settingRows ?? []).find((r) => String(r.key) === PUNTPICKS_SETTING_KEYS.dailyDeepResearches)
        ?.value as string | undefined,
      PUNTPICKS_DEFAULTS.dailyDeepResearches,
    );
    const { data: fixtures } = await db
      .from("fixtures")
      .select("id, competition, home, away, kickoff_at, status")
      .in("id", run.fixture_ids ?? []);
    const open = (fixtures ?? []).filter(
      (f) =>
        String(f.status) === "scheduled" &&
        Date.parse(String(f.kickoff_at)) - now.getTime() > 10 * 60_000,
    );
    const { data: existing } = await db
      .from("puntpicks_drafts")
      .select("fixture_id")
      .eq("run_id", run.id);
    const have = new Set((existing ?? []).map((r) => String(r.fixture_id)));
    const todo = open.filter((f) => !have.has(String(f.id)));

    const dayDeep = await db
      .from("puntpicks_research")
      .select("fixture_id", { count: "exact", head: true })
      .gte("researched_at", sastDayStart(now));
    const state = {
      used: dayDeep.count ?? 0,
      claim: null as Parameters<typeof freshResearch>[4]["claim"],
    };
    let done = have.size;
    let skipped = 0;

    await Promise.all(
      todo.map(async (row) => {
        if (Date.now() - started > WORKER_BUDGET_MS) {
          skipped += 1; // left for the next tick
          return;
        }
        const f = {
          id: String(row.id),
          competition: String(row.competition),
          home: String(row.home),
          away: String(row.away),
          kickoffAt: String(row.kickoff_at),
        };
        const model = await modelFor(db, f);
        let research = await cachedResearch(db, f.id, f.kickoffAt, now);
        let tier: PuntPicksTier = run.tier;
        if (run.tier === "deep" && !research) {
          research = await freshResearch(db, f, dailyDeep, now, state);
          // No fresh research (budget, cap or provider): charged at the Quick price.
          if (!research) tier = "quick";
        }
        const draft = buildDraft({ tier, model, research });
        done += 1;
        await db
          .from("puntpicks_runs")
          .update({ done, updated_at: new Date().toISOString() })
          .eq("id", run.id);
        if (!draft) return;
        await db.from("puntpicks_drafts").upsert(
          {
            run_id: run.id,
            user_id: run.user_id,
            fixture_id: f.id,
            tier,
            selection: draft.selection,
            confidence: draft.confidence,
            reasoning_code: draft.reasoningCode,
            facts: draft.facts,
            summary: draft.summary,
            sources: draft.sources,
            status: "pending",
          },
          { onConflict: "run_id,fixture_id", ignoreDuplicates: true },
        );
      }),
    );

    const { count: drafted } = await db
      .from("puntpicks_drafts")
      .select("id", { count: "exact", head: true })
      .eq("run_id", run.id);
    const attempted = drafted ?? 0;
    if (skipped > 0) {
      // Out of time: release the run so the next tick continues it.
      await db
        .from("puntpicks_runs")
        .update({ status: "queued", updated_at: new Date().toISOString() })
        .eq("id", run.id);
      return run.id;
    }
    if (attempted === 0) {
      await fail("no_drafts");
      return run.id;
    }
    const { data: paid, error: payError } = await db.rpc("puntpicks_deliver_as", {
      p_run: run.id,
      p_user: run.user_id,
    });
    if (payError || !paid) {
      await fail(puntPicksErrorKey(payError?.message));
      return run.id;
    }
    const receipt = paid as { drafts?: number };
    await notifyMember(db, run.user_id, true, Number(receipt.drafts ?? attempted));
    await db
      .from("puntpicks_runs")
      .update({ notified_at: new Date().toISOString() })
      .eq("id", run.id);
    return run.id;
  } catch (error) {
    console.error("PuntPicks worker failed", error);
    await fail("unavailable");
    return run.id;
  }
}
