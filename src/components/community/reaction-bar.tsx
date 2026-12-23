import { useEffect, useMemo, useState } from "react";
import { ThumbsUp } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/components/session";
import { cn } from "@/lib/utils";
import type { SupabaseClient } from "@supabase/supabase-js";

const db = supabase as unknown as SupabaseClient;

type Reaction = "like" | "love" | "haha" | "wow" | "sad" | "angry";
type Target = "community_post" | "fixture_result";
export type ReactionRow = { id: string; user_id: string; reaction: Reaction };
export const EMPTY_REACTION_ROWS: ReactionRow[] = [];

const choices: { value: Reaction; label: string; emoji: string }[] = [
  { value: "like", label: "Like", emoji: "👍" },
  { value: "love", label: "Love", emoji: "❤️" },
  { value: "haha", label: "Haha", emoji: "😂" },
  { value: "wow", label: "Wow", emoji: "😮" },
  { value: "sad", label: "Sad", emoji: "😢" },
  { value: "angry", label: "Angry", emoji: "😡" },
];

export function ReactionBar({
  targetType,
  targetId,
  compact = false,
  initialRows,
}: {
  targetType: Target;
  targetId: string;
  compact?: boolean;
  initialRows?: ReactionRow[];
}) {
  const { profile, isSignedIn } = useSession();
  const [rows, setRows] = useState<ReactionRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => {
    if (initialRows !== undefined) {
      setRows(initialRows);
      return;
    }
    let active = true;
    const load = async () => {
      const { data, error } = await db
        .from("social_reactions")
        .select("id,user_id,reaction")
        .eq("target_type", targetType)
        .eq("target_id", targetId);
      if (!active) return;
      if (error) {
        console.error("reaction load failed", error);
        return;
      }
      setRows((data ?? []) as ReactionRow[]);
    };
    void load();
    const channel = supabase
      .channel(`social-reactions-${targetType}-${targetId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "social_reactions",
          filter: `target_id=eq.${targetId}`,
        },
        () => void load(),
      )
      .subscribe();
    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [targetType, targetId, initialRows]);

  const counts = useMemo(() => {
    const result = new Map<Reaction, number>();
    for (const row of rows) result.set(row.reaction, (result.get(row.reaction) ?? 0) + 1);
    return [...result.entries()].sort((a, b) => b[1] - a[1]);
  }, [rows]);
  const mine = rows.find((row) => row.user_id === profile?.id);

  async function react(value: Reaction) {
    if (!isSignedIn || !profile?.id) {
      toast.error("Sign in with a verified Puntr account to react.");
      return;
    }
    if (busy) return;
    setBusy(true);
    const previous = rows;
    const existing = rows.find((row) => row.user_id === profile.id);
    if (existing?.reaction === value) {
      setRows((current) => current.filter((row) => row.user_id !== profile.id));
      const { error } = await db.from("social_reactions").delete().eq("id", existing.id);
      if (error) {
        setRows(previous);
        toast.error("Reaction could not be removed.");
      }
    } else if (existing) {
      setRows((current) =>
        current.map((row) => (row.id === existing.id ? { ...row, reaction: value } : row)),
      );
      const { error } = await db
        .from("social_reactions")
        .update({ reaction: value })
        .eq("id", existing.id);
      if (error) {
        setRows(previous);
        toast.error("Reaction could not be updated.");
      }
    } else {
      const optimistic = { id: `pending-${profile.id}`, user_id: profile.id, reaction: value };
      setRows((current) => [...current, optimistic]);
      const { data, error } = await db
        .from("social_reactions")
        .insert({
          target_type: targetType,
          target_id: targetId,
          user_id: profile.id,
          reaction: value,
        })
        .select("id,user_id,reaction")
        .single();
      if (error) {
        setRows(previous);
        toast.error("Reaction could not be saved.");
      } else if (data)
        setRows((current) =>
          current.map((row) => (row.id === optimistic.id ? (data as ReactionRow) : row)),
        );
      else setRows(previous);
    }
    setBusy(false);
    setPickerOpen(false);
  }

  return (
    <div
      className="relative flex flex-wrap items-center gap-2"
      onMouseLeave={() => setPickerOpen(false)}
    >
      <button
        type="button"
        disabled={busy}
        onClick={() => (mine ? void react(mine.reaction) : setPickerOpen((v) => !v))}
        onContextMenu={(event) => {
          event.preventDefault();
          setPickerOpen(true);
        }}
        aria-label={mine ? `Remove ${mine.reaction} reaction` : "React"}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
          mine
            ? "border-primary/40 bg-primary/10 text-primary"
            : "border-border text-muted-foreground hover:border-primary/40 hover:text-primary",
        )}
      >
        {mine ? (
          <span>{choices.find((c) => c.value === mine.reaction)?.emoji}</span>
        ) : (
          <ThumbsUp className="size-3.5" />
        )}
        {mine ? choices.find((c) => c.value === mine.reaction)?.label : "React"}
      </button>
      <button
        type="button"
        onClick={() => setPickerOpen((v) => !v)}
        className="text-[11px] text-muted-foreground hover:text-foreground"
        aria-label="Choose reaction"
      >
        {counts.reduce((n, [, count]) => n + count, 0)} {compact ? "" : "reactions"}
      </button>
      {counts.length > 0 && (
        <div
          className="flex items-center -space-x-1"
          aria-label={counts.map(([kind, count]) => `${kind}: ${count}`).join(", ")}
        >
          {counts.slice(0, 3).map(([kind, count]) => (
            <span
              key={kind}
              title={`${kind}: ${count}`}
              className="grid size-5 place-items-center rounded-full border border-background bg-muted text-[11px]"
            >
              {choices.find((c) => c.value === kind)?.emoji}
            </span>
          ))}
        </div>
      )}
      {pickerOpen && (
        <div
          className="absolute bottom-full left-0 z-30 mb-2 flex gap-1 rounded-full border border-border bg-card p-2 shadow-xl"
          role="group"
          aria-label="Choose a reaction"
        >
          {choices.map((choice) => (
            <button
              key={choice.value}
              type="button"
              title={choice.label}
              aria-label={choice.label}
              onClick={() => void react(choice.value)}
              className="grid size-9 place-items-center rounded-full text-xl transition-transform hover:scale-125 hover:bg-muted"
            >
              {choice.emoji}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
