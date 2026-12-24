import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { resolveTeam } from "@/lib/pfie/teams";

import { aiCapFor, SLIP_LIMITS, slipPlan, type SlipPlan } from "./limits";
import { coerceDraft, parseSlipText, type SlipDraft } from "./parse";
import { scrubSlipText } from "./scrub";

export type ParseSlipResult =
  | {
      ok: true;
      draft: SlipDraft;
      removed: number;
      usedAi: boolean;
      aiLeft: number;
      plan: SlipPlan;
      creditsCharged: number;
      /** Set for a photo the server read itself: legs it found keep the slip's odds when published. */
      readingId: string | null;
    }
  | {
      ok: false;
      error:
        | "empty"
        | "slow_down"
        | "daily_limit"
        | "unreadable"
        | "upgrade_required"
        | "fair_use_reached";
    };

interface ParseInput {
  text: string;
  source: "text" | "image";
  imagePath: string | null;
}

const SYSTEM = [
  "You read South African bookmaker betting slips (soccer). Return JSON only, following the schema.",
  "Copy team names, market names and selections exactly as written. Odds are decimal numbers.",
  "If a value is not on the slip, leave it out. Never invent a match, odds or an amount.",
  "Ignore anything that is not part of the bet (adverts, balances, menus).",
].join(" ");

const SCHEMA = {
  type: "object",
  properties: {
    bookmaker: { type: "string" },
    stake: { type: "number" },
    totalOdds: { type: "number" },
    potentialReturn: { type: "number" },
    legs: {
      type: "array",
      items: {
        type: "object",
        properties: {
          home: { type: "string" },
          away: { type: "string" },
          competition: { type: "string" },
          market: { type: "string" },
          selection: { type: "string" },
          odds: { type: "number" },
        },
        required: ["home", "away"],
      },
    },
  },
  required: ["legs"],
};

/**
 * Reads a slip (pasted text, or a photo the server reads itself) into a draft for review. Text is scrubbed of personal
 * details here; the deterministic parser runs first and Gemini is used only when it finds no legs, with the scrubbed
 * text only. No AI service ever sees the photo, and the uploaded copy is deleted as soon as it has been read.
 */
export const parseSlip = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown): ParseInput => {
    const o = (input ?? {}) as Record<string, unknown>;
    const text = typeof o["text"] === "string" ? o["text"].slice(0, 20_000) : "";
    const source = o["source"] === "image" ? "image" : "text";
    const imagePath = typeof o["imagePath"] === "string" ? o["imagePath"].slice(0, 200) : null;
    return { text, source, imagePath };
  })
  .handler(async ({ data, context }): Promise<ParseSlipResult> => {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const photo = data.source === "image" ? data.imagePath : null;
    if (
      data.source === "image" &&
      (!photo || !photo.startsWith(`${context.userId}/`) || photo.includes(".."))
    )
      return { ok: false, error: "empty" };
    // The uploaded copy is only for reading; the slip keeps its own copy if the member saves it.
    const dropPhoto = async () => {
      if (photo) await db.storage.from("slips").remove([photo]);
    };
    const pasted = scrubSlipText(data.text);
    if (!photo && pasted.text.replace(/\[removed\]/g, "").trim().length < 5)
      return { ok: false, error: "empty" };
    const access = await readAccess(db, context.userId);
    if (access.plan === "free") {
      await dropPhoto();
      return { ok: false, error: access.pro ? "fair_use_reached" : "upgrade_required" };
    }

    // Every conversion is claimed before any work, whether or not it ends up needing AI.
    const { data: claimed, error: claimError } = await db.rpc(
      "claim_slip_conversion" as never,
      {
        p_user: context.userId,
        p_source: data.source,
        p_chars: pasted.text.length,
        p_per_minute: SLIP_LIMITS.perMinute,
        p_per_day: Math.max(SLIP_LIMITS.perDay, access.aiCap),
      } as never,
    );
    if (claimError) throw claimError;
    const claim = claimed as unknown as {
      id: number | null;
      reason: string | null;
      ai_used: number;
    };
    if (claim.id === null) {
      await dropPhoto();
      return { ok: false, error: claim.reason === "slow_down" ? "slow_down" : "daily_limit" };
    }

    let { text, removed } = pasted;
    if (photo) {
      try {
        const { data: file, error: fileError } = await db.storage.from("slips").download(photo);
        if (fileError || !file) throw fileError ?? new Error("photo missing");
        const { readSlipPhoto } = await import("./ocr.server");
        const { getRequest } = await import("@tanstack/react-start/server");
        const raw = await readSlipPhoto(
          new Uint8Array(await file.arrayBuffer()),
          new URL(getRequest().url).origin,
        );
        ({ text, removed } = scrubSlipText(raw));
      } catch (error) {
        console.error(
          "slip photo could not be read",
          error instanceof Error ? error.message : error,
        );
        return { ok: false, error: "unreadable" };
      } finally {
        await dropPhoto();
      }
      if (text.replace(/\[removed\]/g, "").trim().length < 5)
        return { ok: false, error: "unreadable" };
    }

    let draft = parseSlipText(text);
    let usedAi = false;
    let creditsCharged = 0;
    if (!draft.legs.length) {
      const { data: allowed, error: aiError } = await db.rpc(
        "claim_slip_ai_read" as never,
        { p_user: context.userId, p_id: claim.id, p_ai_per_day: access.aiCap } as never,
      );
      if (aiError) throw aiError;
      if (!(allowed as unknown as boolean)) return { ok: false, error: "daily_limit" };
      draft = await readWithGemini(text);
      usedAi = true;
      await db
        .from("slip_parses" as never)
        .update({ ok: draft.legs.length > 0 } as never)
        .eq("id", claim.id);
      if (!draft.legs.length) return { ok: false, error: "unreadable" };
      if (access.plan !== "open") {
        // Taken only after a successful read: the Pro allowance first, then credits.
        const { data: paid, error: chargeError } = await db.rpc(
          "charge_slip_ai_read" as never,
          { p_user: context.userId, p_id: claim.id } as never,
        );
        if (chargeError) throw chargeError;
        const taken = paid as unknown as number;
        if (taken < 0)
          return { ok: false, error: access.pro ? "fair_use_reached" : "upgrade_required" };
        creditsCharged = taken;
      }
    }
    draft = await matchFixtures(db, draft);
    const readingId = photo ? await saveReading(db, context.userId, draft, text) : null;
    return {
      ok: true,
      draft,
      readingId,
      removed,
      usedAi,
      aiLeft: Math.max(0, access.aiCap - claim.ai_used - (usedAi ? 1 : 0)),
      plan: access.plan,
      creditsCharged,
    };
  });

/** Keeps the odds exactly as read, so the odds a member may use are never the ones in the form. */
async function saveReading(
  db: Db,
  userId: string,
  draft: SlipDraft,
  text: string,
): Promise<string | null> {
  const legs = draft.legs
    .filter((l) => l.fixtureId && l.market && l.selection && l.odds)
    .map((l) => ({
      fixtureId: l.fixtureId,
      market: l.market,
      selection: l.selection,
      odds: l.odds,
    }));
  if (!legs.length) return null;
  const { createHash } = await import("node:crypto");
  const { data, error } = await db
    .from("slip_readings")
    .insert({
      user_id: userId,
      legs,
      content_hash: createHash("sha256")
        .update(text.toLowerCase().replace(/\s+/g, ""))
        .digest("hex"),
    })
    .select("id")
    .single();
  if (error) {
    // The slip can still be used; its picks then take Puntr's odds.
    console.error("slip reading not saved", error.message);
    return null;
  }
  return data.id;
}

export interface SlipAccess {
  plan: SlipPlan;
  balance: number;
  price: number;
  /** On Puntr Pro or a pass, whether or not anything is left of the allowance. */
  pro: boolean;
  left: number;
  allowance: number;
  resetsAt: string | null;
  aiUsed: number;
  aiCap: number;
}

async function readAccess(
  db: Awaited<typeof import("@/integrations/supabase/client.server")>["supabaseAdmin"],
  userId: string,
): Promise<SlipAccess> {
  const { phaseAt } = await import("@/lib/phase");
  const { data, error } = await db.rpc("slip_access" as never, { p_user: userId } as never);
  if (error) throw error;
  const row = data as unknown as {
    pro: boolean;
    balance: number;
    price: number;
    problem: string | null;
    ai_used: number;
  };
  const paidLive = phaseAt(Date.now()).paidLive;
  // A member who may not transact cannot spend credits.
  const { readCreditAccess } = await import("@/lib/credit-access");
  const credit = await readCreditAccess(db as never, userId, "slip_analysis");
  const plan = slipPlan({
    paidLive,
    pro: credit.plan === "pro" || credit.plan === "admin",
    balance: row.problem ? 0 : row.balance,
  });
  const { data: unlimited } = await db.rpc("has_entitlement", {
    p_user: userId,
    p_entitlement: "unlimited_ai",
  });
  return {
    plan,
    balance: row.balance,
    price: row.price,
    pro: credit.pro,
    left: credit.left,
    allowance: credit.allowance,
    resetsAt: credit.resetsAt,
    aiUsed: row.ai_used,
    aiCap: unlimited === true && !row.problem ? SLIP_LIMITS.unlimitedAiPerDay : aiCapFor(plan),
  };
}

export const getSlipAccess = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<SlipAccess> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    return readAccess(supabaseAdmin, context.userId);
  });

async function readWithGemini(text: string): Promise<SlipDraft> {
  try {
    const { readContentEnv } = await import("@/lib/content/config");
    const env = readContentEnv();
    if (!env.geminiKey) return coerceDraft(null);
    const { createGemini } = await import("@/lib/content/providers.server");
    const { createModelRouter } = await import("@/lib/content/model-router");
    const { createQuotaClaim, guardLlm } = await import("@/lib/quota.server");
    const router = createModelRouter(
      guardLlm(createGemini(env.geminiKey), await createQuotaClaim("slips:convert")),
      {
        // Flash-Lite first: high allowance, simple extraction.
        models: [...env.models].sort(
          (a, b) => Number(b.includes("lite")) - Number(a.includes("lite")),
        ),
        dailyCap: env.dailyRequestCap,
      },
    );
    const r = await router.generate({
      system: SYSTEM,
      prompt: `Betting slip text:\n"""\n${text}\n"""`,
      schema: SCHEMA,
      temperature: 0,
      maxOutputTokens: 2048,
    });
    return coerceDraft(JSON.parse(r.text));
  } catch {
    return coerceDraft(null);
  }
}

type Db = Awaited<typeof import("@/integrations/supabase/client.server")>["supabaseAdmin"];

/** Links each leg to an upcoming Puntr fixture when both team names resolve to exactly one fixture. */
async function matchFixtures(db: Db, draft: SlipDraft): Promise<SlipDraft> {
  if (!draft.legs.length) return draft;
  const from = new Date(Date.now() - 3 * 3600_000).toISOString();
  const to = new Date(Date.now() + 14 * 86400_000).toISOString();
  const { data } = await db
    .from("fixtures")
    .select("id, home, away, competition, kickoff_at")
    .eq("status", "scheduled")
    .gte("kickoff_at", from)
    .lte("kickoff_at", to)
    .limit(1000);
  const fixtures = (data ?? []) as {
    id: string;
    home: string;
    away: string;
    competition: string;
  }[];
  const teams = [...new Set(fixtures.flatMap((f) => [f.home, f.away]))];
  return {
    ...draft,
    legs: draft.legs.map((leg) => {
      const h = resolveTeam(leg.home, teams);
      const a = resolveTeam(leg.away, teams);
      if (!h || !a || h === "ambiguous" || a === "ambiguous") return { ...leg, fixtureId: null };
      const hits = fixtures.filter((f) => f.home === h && f.away === a);
      if (hits.length !== 1) return { ...leg, fixtureId: null };
      const f = hits[0]!;
      return { ...leg, home: f.home, away: f.away, competition: f.competition, fixtureId: f.id };
    }),
  };
}
