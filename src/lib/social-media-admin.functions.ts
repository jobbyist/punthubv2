/** Admin-only social publishing workspace. Provider keys and storage writes stay server-side. */
import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type Ctx = { supabase: SupabaseClient; userId: string };
type Result<T = undefined> =
  { ok: true; data?: T } | { ok: false; code: "forbidden" | "invalid" | "error"; message?: string };
const obj = (v: unknown) =>
  typeof v === "object" && v !== null ? (v as Record<string, unknown>) : {};
const text = (v: unknown, max: number) => {
  if (typeof v !== "string" || !v.trim() || v.length > max) throw new Error("Invalid text");
  return v.trim();
};
const uuid = (v: unknown) => {
  if (typeof v !== "string" || !/^[0-9a-f-]{36}$/i.test(v)) throw new Error("Invalid ID");
  return v;
};
const PLATFORMS = ["instagram", "facebook", "x"] as const;
const FORMATS = ["square", "portrait", "landscape", "story"] as const;
const STATUSES = ["draft", "scheduled", "published", "archived"] as const;
async function adminDb(ctx: Ctx) {
  const { data } = await ctx.supabase.rpc("is_admin");
  if (data !== true) return null;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as unknown as SupabaseClient;
}
async function audit(
  db: SupabaseClient,
  userId: string,
  action: string,
  id: string,
  detail: Record<string, unknown> = {},
) {
  await db.from("admin_actions").insert({ admin_id: userId, action, target: id, detail });
}
export interface SocialPost {
  id: string;
  title: string;
  topic: string;
  caption: string;
  platform: string;
  format: string;
  status: string;
  scheduledAt: string | null;
  creativeUrl: string | null;
  hashtags: string[];
  campaign: string | null;
  createdAt: string;
  updatedAt: string;
}
function mapPost(r: Record<string, unknown>): SocialPost {
  return {
    id: String(r["id"]),
    title: String(r["title"]),
    topic: String(r["topic"]),
    caption: String(r["caption"]),
    platform: String(r["platform"]),
    format: String(r["format"]),
    status: String(r["status"]),
    scheduledAt: (r["scheduled_at"] as string | null) ?? null,
    creativeUrl: (r["creative_url"] as string | null) ?? null,
    hashtags: Array.isArray(r["hashtags"]) ? (r["hashtags"] as string[]) : [],
    campaign: (r["campaign"] as string | null) ?? null,
    createdAt: String(r["created_at"]),
    updatedAt: String(r["updated_at"]),
  };
}
export const adminSocialMediaDesk = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await adminDb(context as Ctx);
    if (!db) return null;
    const { data, error } = await db
      .from("social_media_posts")
      .select("*")
      .order("updated_at", { ascending: false })
      .limit(150);
    if (error) {
      if (error.code === "PGRST205" || error.code === "42P01")
        return { posts: [], migrationPending: true };
      throw new Error("Unable to load social calendar");
    }
    return {
      posts: ((data ?? []) as Record<string, unknown>[]).map(mapPost),
      migrationPending: false,
    };
  });
export const adminSocialMediaSave = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => {
    const o = obj(input);
    const platform = String(o["platform"]);
    const format = String(o["format"]);
    const status = String(o["status"]);
    if (
      !(PLATFORMS as readonly string[]).includes(platform) ||
      !(FORMATS as readonly string[]).includes(format) ||
      !(STATUSES as readonly string[]).includes(status)
    )
      throw new Error("Invalid post options");
    const scheduledAt =
      o["scheduledAt"] === null || o["scheduledAt"] === "" ? null : text(o["scheduledAt"], 64);
    if (status === "scheduled" && (!scheduledAt || !Number.isFinite(Date.parse(scheduledAt))))
      throw new Error("A valid schedule time is required");
    return {
      id: typeof o["id"] === "string" ? uuid(o["id"]) : null,
      title: text(o["title"], 140),
      topic: text(o["topic"], 500),
      caption: text(o["caption"], 5000),
      platform,
      format,
      status,
      scheduledAt,
      campaign: typeof o["campaign"] === "string" ? o["campaign"].slice(0, 100) : null,
      creativeUrl:
        typeof o["creativeUrl"] === "string" && /^https:\/\//.test(o["creativeUrl"])
          ? o["creativeUrl"].slice(0, 2000)
          : null,
      hashtags: Array.isArray(o["hashtags"])
        ? o["hashtags"].filter((x): x is string => typeof x === "string").slice(0, 30)
        : [],
    };
  })
  .handler(async ({ data, context }): Promise<Result<{ id: string }>> => {
    const ctx = context as Ctx;
    const db = await adminDb(ctx);
    if (!db) return { ok: false, code: "forbidden" };
    const values = {
      title: data.title,
      topic: data.topic,
      caption: data.caption,
      platform: data.platform,
      format: data.format,
      status: data.status,
      scheduled_at: data.scheduledAt,
      campaign: data.campaign,
      creative_url: data.creativeUrl,
      hashtags: data.hashtags,
      updated_at: new Date().toISOString(),
    };
    const result = data.id
      ? await db.from("social_media_posts").update(values).eq("id", data.id).select("id").single()
      : await db
          .from("social_media_posts")
          .insert({ ...values, created_by: ctx.userId })
          .select("id")
          .single();
    if (result.error || !result.data)
      return { ok: false, code: "error", message: result.error?.message ?? "Save failed" };
    await audit(
      db,
      ctx.userId,
      data.id ? "social_media.edit" : "social_media.create",
      String(result.data.id),
      { platform: data.platform, status: data.status },
    );
    return { ok: true, data: { id: String(result.data.id) } };
  });
export const adminSocialMediaDelete = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => ({ id: uuid(obj(input)["id"]) }))
  .handler(async ({ data, context }): Promise<Result> => {
    const ctx = context as Ctx;
    const db = await adminDb(ctx);
    if (!db) return { ok: false, code: "forbidden" };
    const { error } = await db.from("social_media_posts").delete().eq("id", data.id);
    if (error) return { ok: false, code: "error", message: error.message };
    await audit(db, ctx.userId, "social_media.delete", data.id);
    return { ok: true };
  });

export interface SocialMediaFixture {
  id: string;
  sport: string;
  competition: string;
  home: string;
  away: string;
  kickoffAt: string;
}

/** Returns a verified Puntr fixture for the requested Johannesburg calendar day. */
export const adminSocialMediaDailyFixture = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => {
    const o = obj(input);
    const day = text(o["day"], 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error("Invalid calendar day");
    return { day };
  })
  .handler(async ({ data, context }): Promise<Result<{ fixture: SocialMediaFixture | null }>> => {
    const ctx = context as Ctx;
    const db = await adminDb(ctx);
    if (!db) return { ok: false, code: "forbidden" };
    const start = new Date(data.day + "T00:00:00+02:00");
    const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
    const { data: rows, error } = await db
      .from("fixtures")
      .select("id,sport,competition,home,away,kickoff_at,status")
      .eq("sport", "soccer")
      .eq("status", "scheduled")
      .gte("kickoff_at", start.toISOString())
      .lt("kickoff_at", end.toISOString())
      .order("kickoff_at", { ascending: true })
      .limit(100);
    if (error)
      return { ok: false, code: "error", message: "Could not verify fixtures for this date" };
    const fixtures = (rows ?? []) as {
      id: string;
      sport: string;
      competition: string;
      home: string;
      away: string;
      kickoff_at: string;
      status: string;
    }[];
    const score = (f: (typeof fixtures)[number]) => {
      const competition = f.competition.toLowerCase();
      const teams = (f.home + " " + f.away).toLowerCase();
      let value = 0;
      if (/betway|premiership|psl|south african premier/.test(competition)) value += 1000;
      if (/kaizer chiefs|orlando pirates|mamelodi sundowns/.test(teams)) value += 250;
      if (/derby|cup final|final/.test(competition + " " + teams)) value += 100;
      return value;
    };
    fixtures.sort(
      (a, b) => score(b) - score(a) || Date.parse(a.kickoff_at) - Date.parse(b.kickoff_at),
    );
    const selected = fixtures[0];
    await audit(db, ctx.userId, "social_media.daily_fixture_lookup", data.day, {
      fixtureId: selected?.id ?? null,
    });
    return {
      ok: true,
      data: {
        fixture: selected
          ? {
              id: selected.id,
              sport: selected.sport,
              competition: selected.competition,
              home: selected.home,
              away: selected.away,
              kickoffAt: selected.kickoff_at,
            }
          : null,
      },
    };
  });

export const adminSocialMediaGenerateCaption = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => {
    const o = obj(input);
    const platform = String(o["platform"]);
    if (!(PLATFORMS as readonly string[]).includes(platform)) throw new Error("Invalid platform");
    return {
      topic: text(o["topic"], 500),
      fixtureId: typeof o["fixtureId"] === "string" ? uuid(o["fixtureId"]) : null,
      platform,
      tone:
        typeof o["tone"] === "string"
          ? o["tone"].slice(0, 80)
          : "Confident, witty, distinctly South African",
      objective:
        typeof o["objective"] === "string"
          ? o["objective"].slice(0, 120)
          : "Engagement and brand awareness",
    };
  })
  .handler(
    async ({
      data,
      context,
    }): Promise<Result<{ caption: string; hashtags: string[]; model: string }>> => {
      const ctx = context as Ctx;
      const db = await adminDb(ctx);
      if (!db) return { ok: false, code: "forbidden" };
      const key = process.env["GEMINI_API_KEY"];
      if (!key)
        return {
          ok: false,
          code: "error",
          message: "GEMINI_API_KEY is not configured on the server",
        };
      const { createGemini } = await import("@/lib/content/providers.server");
      const { DEFAULT_GEMINI_MODELS } = await import("@/lib/content/config");
      const schema = {
        type: "OBJECT",
        properties: {
          caption: { type: "STRING" },
          hashtags: { type: "ARRAY", items: { type: "STRING" } },
        },
        required: ["caption", "hashtags"],
      };
      const system =
        "You are Puntr's senior social media copywriter. Write accurate, high-energy South African sports/community brand copy. Never encourage betting, chasing losses, guaranteed wins, or risky gambling. Include 18+ and responsible-play framing where appropriate. Do not invent fixtures, odds, promotions, results, or product claims. Return only schema-compliant JSON.";
      let verifiedFixture = "";
      if (data.fixtureId) {
        const { data: fixture } = await db
          .from("fixtures")
          .select("id,sport,competition,home,away,kickoff_at,status")
          .eq("id", data.fixtureId)
          .maybeSingle();
        if (
          !fixture ||
          fixture.status !== "scheduled" ||
          Date.parse(fixture.kickoff_at) <= Date.now()
        )
          return {
            ok: false,
            code: "invalid",
            message:
              "This fixture is no longer available for predictions. Refresh the daily fixture before generating content.",
          };
        verifiedFixture = ` Verified Puntr fixture: ${fixture.home} vs ${fixture.away}; ${fixture.competition}; kickoff ${new Date(fixture.kickoff_at).toLocaleString("en-ZA", { timeZone: "Africa/Johannesburg" })} SAST. Use only these details and do not predict a guaranteed outcome.`;
      }
      const giveaway = data.fixtureId
        ? " Include the monthly voucher giveaway accurately: individual members of qualifying Festive League and private mini-leagues earn entries; 4–7 members = 1 entry per member, 8–14 = 2, 15+ = 3; maximum 3 entries per person. The public PSL Season Mini League is excluded. Giveaway prizes up to R250; refer to full rules and Ts & Cs on Puntr's website. Do not say leagues themselves are entered."
        : "";
      const prompt = `Create one original ${data.platform} post. Topic: ${data.topic}.${verifiedFixture}${giveaway} Tone: ${data.tone}. Objective: ${data.objective}. Adapt length and CTA to the platform. Mention the free PSL Score Predictor mini league and private mini-leagues where appropriate. Keep it engaging, accurate and compliant. Hashtags should be relevant and limited to 3-7.`;
      let last = "No Gemini model was available";
      for (const model of DEFAULT_GEMINI_MODELS) {
        try {
          const result = await createGemini(key).generate(model, {
            system,
            prompt,
            temperature: 0.75,
            maxOutputTokens: 900,
            schema,
          });
          const parsed = JSON.parse(result.text) as { caption?: unknown; hashtags?: unknown };
          if (typeof parsed.caption !== "string" || !parsed.caption.trim())
            throw new Error("Empty caption response");
          await audit(db, ctx.userId, "social_media.caption_generate", data.platform, { model });
          return {
            ok: true,
            data: {
              caption: parsed.caption.trim(),
              hashtags: Array.isArray(parsed.hashtags)
                ? parsed.hashtags.filter((x): x is string => typeof x === "string").slice(0, 10)
                : [],
              model,
            },
          };
        } catch (error) {
          last = error instanceof Error ? error.message : "Gemini request failed";
        }
      }
      return { ok: false, code: "error", message: last };
    },
  );
export const adminSocialMediaGenerateCreative = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => {
    const o = obj(input);
    const format = String(o["format"]);
    const platform = String(o["platform"]);
    if (
      !(FORMATS as readonly string[]).includes(format) ||
      !(PLATFORMS as readonly string[]).includes(platform)
    )
      throw new Error("Invalid creative options");
    return {
      title: text(o["title"], 100),
      topic: text(o["topic"], 500),
      fixtureId: typeof o["fixtureId"] === "string" ? uuid(o["fixtureId"]) : null,
      platform,
      format,
    };
  })
  .handler(
    async ({ data, context }): Promise<Result<{ url: string; width: number; height: number }>> => {
      const ctx = context as Ctx;
      const db = await adminDb(ctx);
      if (!db) return { ok: false, code: "forbidden" };
      const dimensions =
        data.format === "story" || data.format === "portrait"
          ? [1080, 1350]
          : data.format === "landscape"
            ? [1200, 675]
            : [1080, 1080];
      const [width, height] = dimensions;
      let fixture: {
        id: string;
        sport: string;
        competition: string;
        home: string;
        away: string;
        kickoff_at: string;
      } | null = null;
      if (data.fixtureId) {
        const { data: current } = await db
          .from("fixtures")
          .select("id,sport,competition,home,away,kickoff_at,status")
          .eq("id", data.fixtureId)
          .maybeSingle();
        if (
          !current ||
          current.status !== "scheduled" ||
          Date.parse(current.kickoff_at) <= Date.now()
        )
          return {
            ok: false,
            code: "invalid",
            message:
              "The selected fixture is no longer upcoming. Refresh the fixture before creating the creative.",
          };
        fixture = current;
      }
      const { coverAssets } = await import("@/lib/newsroom-cover-assets.server");
      const assets = coverAssets();
      const esc = (s: string) =>
        s
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;");
      const words = data.title.trim().split(/\s+/);
      const lines: string[] = [];
      let line = "";
      for (const word of words) {
        const next = line ? line + " " + word : word;
        if (next.length > 24 && line) {
          lines.push(line);
          line = word;
        } else line = next;
        if (lines.length >= 4) break;
      }
      if (line && lines.length < 4) lines.push(line);
      const fontSize = width === 1080 && height === 1350 ? 68 : 58;
      const startY = height * 0.48 - (lines.length - 1) * fontSize * 0.58;
      const titleSvg = lines
        .map(
          (v, i) =>
            `<text x="72" y="${Math.round(startY + i * fontSize * 1.2)}" font-family="Montserrat,Arial,sans-serif" font-weight="800" font-size="${fontSize}" fill="#fff">${esc(v)}</text>`,
        )
        .join("");
      const fixtureSvg = fixture
        ? `<rect x="64" y="${height * 0.6}" width="${width - 128}" height="${height * 0.17}" rx="24" fill="#080D09" stroke="#16A34A" stroke-width="3"/><text x="${width / 2}" y="${height * 0.65}" text-anchor="middle" font-family="Arial,sans-serif" font-size="24" font-weight="700" fill="#16A34A">${esc(fixture.competition.toUpperCase())}</text><text x="${width / 2}" y="${height * 0.7}" text-anchor="middle" font-family="Montserrat,Arial,sans-serif" font-size="34" font-weight="800" fill="#fff">${esc(fixture.home)}  VS  ${esc(fixture.away)}</text><text x="${width / 2}" y="${height * 0.745}" text-anchor="middle" font-family="Arial,sans-serif" font-size="20" fill="#fff">${esc(new Date(fixture.kickoff_at).toLocaleString("en-ZA", { timeZone: "Africa/Johannesburg", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }))} SAST</text><text x="${width / 2}" y="${height * 0.8}" text-anchor="middle" font-family="Arial,sans-serif" font-size="22" font-weight="800" letter-spacing="2" fill="#fff">MAKE YOUR SCORE PREDICTION</text><text x="${width / 2}" y="${height * 0.85}" text-anchor="middle" font-family="Arial,sans-serif" font-size="18" font-weight="700" fill="#16A34A">MONTHLY VOUCHER GIVEAWAY · UP TO R250</text>`
        : "";
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#111"/><stop offset="1" stop-color="#202820"/></linearGradient><style>@font-face{font-family:Montserrat;src:url(${assets.montserrat800}) format("woff2");font-weight:800}</style></defs><rect width="100%" height="100%" fill="url(#g)"/><path d="M0 ${height * 0.78} L${width} ${height * 0.52} V${height} H0Z" fill="#16A34A"/><rect x="0" y="0" width="14" height="100%" fill="#16A34A"/><image href="${assets.logo}" x="72" y="54" width="220" height="94" preserveAspectRatio="xMinYMid meet"/><text x="72" y="${height * 0.27}" font-family="Arial,sans-serif" font-size="22" font-weight="700" letter-spacing="3" fill="#16A34A">PUNTR / ${esc(data.platform.toUpperCase())}</text>${titleSvg}${fixtureSvg}<text x="72" y="${height - 70}" font-family="Arial,sans-serif" font-size="20" fill="#fff">18+  •  PLAY RESPONSIBLY  •  PUNTR.CO.ZA</text></svg>`;
      const path = `social/${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}.svg`;
      const { data: uploaded, error } = await db.storage
        .from("puntr-social-creatives")
        .upload(path, new Blob([svg], { type: "image/svg+xml" }), {
          contentType: "image/svg+xml",
          upsert: false,
        });
      if (error || !uploaded)
        return { ok: false, code: "error", message: error?.message ?? "Creative upload failed" };
      const { data: publicUrl } = db.storage.from("puntr-social-creatives").getPublicUrl(path);
      await audit(db, ctx.userId, "social_media.creative_generate", path, {
        format: data.format,
        width,
        height,
      });
      return { ok: true, data: { url: publicUrl.publicUrl, width, height } };
    },
  );
