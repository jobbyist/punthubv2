/** Face-Off: two members, six moments, both calls in secret. The database decides everything; this only draws it. */
export const ATTACKS = ["middle", "wide", "keep"] as const;
export const DEFENCES = ["deep", "press", "show"] as const;
export type AttackCall = (typeof ATTACKS)[number];
export type DefenceCall = (typeof DEFENCES)[number];
export type FaceoffCall = AttackCall | DefenceCall;
export type FaceoffOutcome = "goal" | "half" | "stopped";

/** The same table as `private.faceoff_outcome`: each attack beats one defence, half beats one and loses to one. */
export const OUTCOMES: Record<AttackCall, Record<DefenceCall, FaceoffOutcome>> = {
  middle: { deep: "stopped", press: "goal", show: "half" },
  wide: { deep: "goal", press: "half", show: "stopped" },
  keep: { deep: "half", press: "stopped", show: "goal" },
};

/** Ready-made lines: nothing typed is ever sent or stored. */
export const QUICK_LINES = [
  "eish",
  "good_call",
  "lucky",
  "you_think",
  "again",
  "well_played",
  "too_easy",
  "watch_this",
  "nervous",
  "sharp",
  "my_turn",
  "respect",
] as const;

export interface Rivalry {
  won: number;
  lost: number;
  drawn: number;
}
export interface FaceoffMember {
  username: string;
  avatar_url: string | null;
}
export interface FaceoffMoment {
  moment: number;
  attacking: boolean;
  mine: FaceoffCall;
  theirs: FaceoffCall;
  my_auto: boolean | null;
  outcome: FaceoffOutcome;
}
export interface FaceoffMatch {
  id: string;
  kind: "friend" | "practice";
  speed: "slow" | "live";
  status: "pending" | "active" | "finished" | "declined" | "cancelled" | "expired";
  now: string;
  /** This member sent the challenge. */
  mine: boolean;
  them: FaceoffMember | null;
  invite: string | null;
  expires_at: string | null;
  moment: number;
  attacking: boolean;
  deadline: string | null;
  my_call: FaceoffCall | null;
  their_call_in: boolean;
  my_goals: number;
  their_goals: number;
  my_missed: number;
  result: "win" | "defeat" | "draw" | null;
  forfeit: boolean;
  finished_at: string | null;
  entry: { free: boolean; credits: number; returned: boolean } | null;
  rivalry: Rivalry | null;
  moments: FaceoffMoment[];
  lines: { id: number; mine: boolean; line: (typeof QUICK_LINES)[number] }[];
  can_talk: boolean;
}
export type FaceoffRow = Omit<FaceoffMatch, "moments" | "lines">;
export interface FaceoffHome {
  free_left: number;
  price: number | null;
  credits: number;
  pro_left: number;
  challenges_off: boolean;
  matches: FaceoffRow[];
  mates: (FaceoffMember & { rivalry: Rivalry })[];
}
export interface FaceoffInvite {
  id: string;
  mine: boolean;
  open: boolean;
  from?: FaceoffMember;
  speed?: "slow" | "live";
  free_left?: number;
  price?: number | null;
}

/** The score as it stood after the first `n` moments, for showing a result one moment at a time. */
export function scoreAfter(moments: FaceoffMoment[], n: number) {
  let me = 0;
  let them = 0;
  for (const m of moments.slice(0, n))
    if (m.outcome === "goal") {
      if (m.attacking) me++;
      else them++;
    }
  return { me, them };
}

/** What waits on this member, most pressing first: answer, your call, waiting, over. */
export type FaceoffTurn = "answer" | "sent" | "call" | "wait" | "over";
export function turnOf(m: FaceoffRow): FaceoffTurn {
  if (m.status === "pending") return m.mine ? "sent" : "answer";
  if (m.status !== "active") return "over";
  return m.my_call ? "wait" : "call";
}
const ORDER: FaceoffTurn[] = ["answer", "call", "wait", "sent", "over"];
export const byTurn = (a: FaceoffRow, b: FaceoffRow) =>
  ORDER.indexOf(turnOf(a)) - ORDER.indexOf(turnOf(b));

/** When to ask the server again: quickly in a live match, slowly otherwise, never once it is over. */
export function faceoffRefresh(m: FaceoffMatch): number | null {
  if (m.kind === "practice") return null;
  if (m.status === "active") return m.speed === "live" ? 2_500 : 20_000;
  if (m.status === "pending") return 20_000;
  return m.can_talk ? 20_000 : null;
}
