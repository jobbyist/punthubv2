// REVIEW BRANCH ONLY. Never merge. Sample data in memory: nothing here reads or writes Puntr's database.
import { createClient } from "@supabase/supabase-js";
import type { Database } from "./types";

const ME = "11111111-1111-4111-8111-111111111111";
const now = Date.now();
const iso = (days: number) => new Date(now - days * 86400_000).toISOString();
const people = ["you", "thabo_10", "lerato_fc", "sipho_za", "naledi", "pieter_k"].map((username, i) => ({
  id: i === 0 ? ME : `22222222-2222-4222-8222-22222222222${i}`,
  username,
}));
const league = (id: string, name: string, code: string, members: number) => ({
  id, name, slug: name.toLowerCase().replace(/\W+/g, "-"), invite_code: code, season_key: "ongoing", max_members: 100,
  owner_id: ME, scoring_mode: "markets", competitions: null, starts_at: iso(9), created_at: iso(9), archived_at: null,
  public_key: null, league_members: [{ count: members }],
});
let leagues = [
  league("aaaaaaaa-0000-4000-8000-000000000001", "Sunday Five-a-side", "SNDYFVE", 1),
  league("aaaaaaaa-0000-4000-8000-000000000002", "Office Predictors", "FFCEPRD", 6),
];
const b64 = (o: unknown) => btoa(JSON.stringify(o)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
const user = {
  id: ME, aud: "authenticated", role: "authenticated", email: "sample@example.invalid", email_confirmed_at: iso(20),
  created_at: iso(20), app_metadata: {}, user_metadata: {}, factors: [], identities: [],
};
const exp = Math.floor(now / 1000) + 86400;
const session = {
  access_token: `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: ME, exp, role: "authenticated", aal: "aal1" })}.c2FtcGxl`,
  refresh_token: "sample", token_type: "bearer", expires_in: 86400, expires_at: exp, user,
};
const profile = {
  id: ME, username: "you", display_name: "You", founding_number: 7, language: "en-ZA", role: "user", referral_code: "SAMPLE",
  marketing_opt_in: false, is_banned: false, avatar_url: null, is_18_attested: true, onboarding_completed_at: iso(19),
};
const table = (n: number) =>
  people.slice(0, n).map((p, i) => {
    const settled = n === 1 ? 0 : 8 - i; const correct = n === 1 ? 0 : Math.max(6 - i, 1);
    return { user_id: p.id, username: p.username, avatar_url: null, picks_settled: settled, correct, points: correct * 3,
      accuracy: settled ? Math.round((1000 * correct) / settled) / 10 : 0, ranked: settled >= 3 };
  });
function rpc(name: string, args: Record<string, unknown>): unknown {
  const l = leagues.find((x) => x.id === args["p_league"]);
  const count = l?.league_members[0]?.count ?? 0;
  if (name === "delete_league") { leagues = leagues.filter((x) => x.id !== args["p_league"]); return Math.max(count - 1, 0); }
  if (name === "league_standings") return table(count);
  if (name === "league_limits") return [{ max_memberships: 10, max_captained: 5, default_max_members: 100, bonus_max_leagues: 3,
    memberships_used: leagues.length, captained_used: leagues.length }];
  if (name === "league_preview") {
    const p = leagues.find((x) => x.invite_code === args["p_code"]);
    return p ? [{ name: p.name, captain: "you", members: p.league_members[0]?.count, origin: "puntr", expected: null, moved: false }] : [];
  }
  if (/^my_(giveaway_win|referral_offer)$|fantasy_my_access|captain_progress/.test(name)) return null;
  if (/^is_|_allowed$|_open$/.test(name)) return true;
  if (/balance|count|sync_my_points/.test(name)) return 0;
  return [];
}
const fake: typeof fetch = async (input, init) => {
  const req = new Request(input, init);
  const url = new URL(req.url);
  const json = (body: unknown, headers: Record<string, string> = {}) =>
    new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json", ...headers } });
  if (url.pathname.startsWith("/auth/v1/user")) return json(user);
  if (url.pathname.startsWith("/auth/v1")) return json(session);
  if (url.pathname.startsWith("/rest/v1/rpc/")) {
    const args = req.method === "GET" ? Object.fromEntries(url.searchParams) : await req.json().catch(() => ({}));
    return json(rpc(url.pathname.split("/").pop()!, args));
  }
  const single = (req.headers.get("accept") ?? "").includes("vnd.pgrst.object");
  const name = url.pathname.split("/").pop();
  const rows: unknown[] = name === "leagues" ? leagues : name === "profiles" ? [profile] : [];
  if (single && !rows[0])
    return new Response(JSON.stringify({ code: "PGRST116", details: "0 rows", message: "none" }), { status: 406, headers: { "content-type": "application/json" } });
  return json(single ? rows[0] : rows, { "content-range": `0-${Math.max(rows.length - 1, 0)}/${rows.length}` });
};
const store: Record<string, string> = { "sb-sample-auth-token": JSON.stringify(session) };
class NoSocket { readyState = 3; close() {} send() {} addEventListener() {} removeEventListener() {} }
export const supabase = createClient<Database>("https://sample.invalid", "sample-key", {
  global: { fetch: fake },
  realtime: { transport: NoSocket as never },
  auth: {
    storageKey: "sb-sample-auth-token", persistSession: true, autoRefreshToken: false, detectSessionInUrl: false,
    storage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => void (store[k] = v), removeItem: (k) => void delete store[k] },
  },
});
