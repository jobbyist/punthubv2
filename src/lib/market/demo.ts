/** REVIEW ONLY. Made-up data so the owner can see the screens before anything is live. This branch is never merged. */
const H = 3600;
const team = (home: string, away: string, competition: string, inHours: number) => ({
  home,
  away,
  competition,
  kickoff_at: new Date(Date.now() + inHours * 3600_000).toISOString(),
});
const T = () => Math.round(Date.now() / 1000);
const crowd = (home: number, draw: number, away: number, members: number) => ({
  home,
  draw,
  away,
  members,
  ai: home + draw + away - members,
});
const line = (rows: [number, number, number][]) =>
  rows.map(([h, a, b]) => [T() - h * H, a, b, Math.round((100 - a - b) * 10) / 10]);
const moves = () => [
  { id: "00000000-0000-0000-0000-000000000001", ...team("Marula Stars", "Savanna Town", "Premier League", 34), series: line([[100, 41.5, 28], [72, 41, 28.2], [60, 42.5, 27.6], [40, 43.5, 27.2], [20, 44.5, 27], [5, 45.2, 27]]), own: [44.6, 27, 28.4], crowd: crowd(6, 0, 1, 2) },
  { id: "00000000-0000-0000-0000-000000000002", ...team("Karoo United", "Protea Park", "Premier League", 37), series: line([[120, 24, 26], [30, 22.5, 25.5], [9, 21.4, 25.2]]), own: [27, 26, 47], crowd: crowd(0, 0, 5, 0) },
  { id: "00000000-0000-0000-0000-000000000003", ...team("Baobab", "Kloof Athletic", "Premier League", 42), series: line([[110, 22, 25], [12, 24, 26]]), own: [30, 29, 41], crowd: crowd(1, 1, 3, 1) },
  { id: "00000000-0000-0000-0000-000000000004", ...team("Riverside", "Mountain View Rovers", "Championship", 37), series: line([[90, 40, 27], [14, 36.6, 27.4]]), own: null, crowd: crowd(0, 0, 0, 0) },
  { id: "00000000-0000-0000-0000-000000000005", ...team("Hillcrest", "Dune City", "Championship", 60), series: line([[50, 50, 25]]), own: [49, 26, 25], crowd: crowd(2, 0, 2, 1) },
];
const call = (i: number, home: string, away: string, was: number, now: number, market = "1X2", selection = "home") => ({
  prediction_id: `p${i}`,
  fixture_id: "00000000-0000-0000-0000-000000000001",
  ...team(home, away, i % 3 ? "Premier League" : "Championship", -24 * i - 5),
  market,
  selection,
  was,
  now,
  points: now - was,
});
const calls = [
  call(0, "Marula Stars", "Savanna Town", 42, 45),
  call(1, "Karoo United", "Protea Park", 50, 53, "1X2", "away"),
  call(2, "Baobab", "Kloof Athletic", 52, 50),
  call(3, "Riverside", "Dune City", 61, 65, "OU25", "over"),
  call(4, "Hillcrest", "Savanna Town", 38, 38),
  call(5, "Protea Park", "Baobab", 47, 46, "BTTS", "yes"),
  call(6, "Dune City", "Marula Stars", 33, 38),
  call(7, "Kloof Athletic", "Riverside", 55, 57, "DC", "1X"),
];
const row = (rank: number, username: string, n: number, ahead: number, average: number, user_id = username) => ({ rank, user_id, username, calls: n, ahead, average });
const ai = [row(1, "tipster_one", 41, 22, 0.9), row(2, "tipster_two", 38, 19, 0.4), row(3, "tipster_three", 35, 15, -0.2)];
const members = [row(1, "kasi_caller", 14, 11, 2.1), row(2, "demo", 8, 5, 1.8, "demo-user"), row(3, "lindi_reads", 12, 7, 1.2), row(4, "gaffer_dbn", 8, 4, 0.6), row(5, "sipho_cpt", 6, 3, 0.3)];
type S = "home" | "draw" | "away" | null;
const wk = (i: number, home: string, away: string, hs: number, as: number, market: S, model: S, community: S) => ({
  id: `00000000-0000-0000-0000-0000000001${String(i).padStart(2, "0")}`,
  home,
  away,
  competition: i % 3 ? "Premier League" : "Championship",
  kickoff_at: new Date(Date.UTC(2026, 11, 29, 12 + i * 6)).toISOString(),
  home_score: hs,
  away_score: as,
  result: hs > as ? "home" : hs < as ? "away" : "draw",
  market,
  model,
  community,
});
const N = ["Marula Stars", "Savanna Town", "Karoo United", "Protea Park", "Baobab", "Kloof Athletic", "Riverside", "Dune City"];
const rows = Array.from({ length: 20 }, (_, i) => {
  const home = N[i % 8]!;
  const away = N[(i * 3 + 1) % 8] === home ? N[(i + 2) % 8]! : N[(i * 3 + 1) % 8]!;
  const hs = (i * 7) % 4;
  const as = (i * 5 + 1) % 3;
  const r: S = hs > as ? "home" : hs < as ? "away" : "draw";
  const other: S = r === "home" ? "away" : "home";
  return wk(i, home, away, hs, as, i % 7 === 3 || i % 6 === 5 ? other : r, i % 5 === 2 || i % 4 === 3 ? other : r, i % 9 === 4 ? null : i % 3 === 1 ? other : r);
});
const right = (k: "market" | "model" | "community") => rows.filter((r) => r[k] === r.result).length;
const week = { start: "2026-12-29", end: "2027-01-04", matches: 20, market: right("market"), model: right("model"), community: right("community"), members: 34, ai: 96, rows };

export const demo = () =>
  typeof window === "undefined"
    ? "member"
    : (new URLSearchParams(window.location.search).get("demo") ??
      sessionStorage.getItem("demo") ??
      "member");
if (typeof window !== "undefined") sessionStorage.setItem("demo", demo());

export function demoAnswer(fn: string, args?: Record<string, unknown>): unknown {
  const state = demo();
  const small = state === "empty";
  const all = ["market_moves", "beat_market", "market_week"];
  switch (fn) {
    case "market_features":
      return { open: all, everyone: all, pro_required: state === "pro", pro: state !== "pro", sponsor: state === "sponsor" ? "Your sponsor" : null };
    case "market_moves":
      return small ? moves().slice(4) : moves();
    case "market_my_alerts":
      return { enabled: false, points: 3, scope: "followed", follows: small ? 0 : 3, phone: !small, matchday: true, allowed: state !== "pro" };
    case "market_save_alerts":
      return null;
    case "market_board":
      return { month: args?.["p_month"] ?? "2027-01-01", min_calls: 5, min_members: 5, qualified: small ? 2 : 5, members: small ? [] : members, ai, me: small ? { calls: 2, ahead: 1, average: 0.5, rank: null } : { calls: 8, ahead: 5, average: 1.8, rank: 2 } };
    case "market_my_calls":
      if (args?.["p_fixture_id"]) return { latest: calls.slice(0, 1), allowed: true, breakdown: null };
      return { latest: small ? [] : calls, allowed: state !== "pro", breakdown: state === "pro" ? null : [{ kind: "timing", key: "early", calls: 5, average: 2.2 }, { kind: "timing", key: "late", calls: 3, average: 0.4 }, { kind: "league", key: "Premier League", calls: 5, average: 2 }, { kind: "league", key: "Championship", calls: 3, average: 0.5 }] };
    case "market_week":
      return small
        ? { week: null, number: null, article: null, weeks: [], so_far: { ...week, matches: 0, market: 0, model: 0, community: 0, rows: [] } }
        : { week, number: 1, article: "guide-to-puntr", weeks: ["2026-12-29"], so_far: null };
    case "market_my_week":
      return { picks: 9, right: 6, market: 5 };
    case "admin_market_features":
      return { states: { market_moves: "off", beat_market: "off", market_week: "off" }, pro_required: false, sponsor: "", since: null, matches: 53, last_point: new Date().toISOString(), alerts_on: 0, alerts_7d: 0, calls_30d: 0, weeks: 0 };
    default:
      return null;
  }
}
