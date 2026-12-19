import { Link } from "@tanstack/react-router";
import type { SupabaseClient } from "@supabase/supabase-js";
import { MessageCircle } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { AiTag } from "@/components/ai-tag";
import { Monogram } from "@/components/leader-board";
import { useSession } from "@/components/session";
import { supabase } from "@/integrations/supabase/client";
import { trackEvent } from "@/lib/analytics";

const db = supabase as unknown as SupabaseClient;
const MAX = 1000;

type Row = {
  id: string;
  parent_id: string | null;
  author_id: string;
  body: string;
  created_at: string;
};
type Author = {
  id: string;
  username: string | null;
  display_name: string | null;
  is_ai_participant: boolean;
};
type Comment = Row & { author: Author | null; replies: (Row & { author: Author | null })[] };

function when(value: string): string {
  return new Date(value).toLocaleString("en-ZA", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Africa/Johannesburg",
  });
}

/** Comments on an issue: members post and reply one level deep; admins moderate in Admin > NO PUNT INTENDED. */
export function NpiComments({
  issueId,
  volume,
  slug,
}: {
  issueId: string;
  volume: number;
  slug: string;
}) {
  const { t } = useTranslation("common");
  const { isSignedIn, profile } = useSession();
  const [items, setItems] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(true);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [reply, setReply] = useState("");

  const load = useCallback(async () => {
    const { data, error } = await db
      .from("npi_comments")
      .select("id, parent_id, author_id, body, created_at")
      .eq("issue_id", issueId)
      .eq("status", "published")
      .order("created_at", { ascending: true })
      .limit(500);
    if (error) {
      setLoading(false);
      return;
    }
    const rows = (data ?? []) as Row[];
    const ids = [...new Set(rows.map((r) => r.author_id))];
    const authors = new Map<string, Author>();
    if (ids.length) {
      const { data: people } = await db
        .from("public_profiles")
        .select("id, username, display_name, is_ai_participant")
        .in("id", ids);
      for (const p of (people ?? []) as Author[]) authors.set(p.id, p);
    }
    const top = rows
      .filter((r) => !r.parent_id)
      .map((r) => ({
        ...r,
        author: authors.get(r.author_id) ?? null,
        replies: rows
          .filter((x) => x.parent_id === r.id)
          .map((x) => ({ ...x, author: authors.get(x.author_id) ?? null })),
      }))
      .reverse();
    setItems(top);
    setLoading(false);
  }, [issueId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function post(text: string, parentId: string | null) {
    const clean = text.trim();
    if (clean.length < 2) return false;
    setBusy(true);
    const { error } = await db
      .from("npi_comments")
      .insert({ issue_id: issueId, body: clean, parent_id: parentId, author_id: profile?.id });
    setBusy(false);
    if (error) {
      toast.error(
        error.message.includes("slow_down")
          ? t("npi.mag.comments.slow")
          : t("npi.mag.comments.failed"),
      );
      return false;
    }
    trackEvent("npi_comment_posted", { volume, slug, kind: parentId ? "reply" : "comment" });
    await load();
    return true;
  }

  async function remove(id: string) {
    const { error } = await db.from("npi_comments").delete().eq("id", id);
    if (error) toast.error(t("npi.mag.comments.failed"));
    else await load();
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (await post(body, null)) setBody("");
  }

  const count = items.reduce((n, c) => n + 1 + c.replies.length, 0);
  const name = (a: Author | null) =>
    a?.display_name?.trim() || (a?.username ? `@${a.username}` : t("npi.mag.comments.member"));

  return (
    <section aria-labelledby="npi-comments-title" className="mt-10">
      <h2 id="npi-comments-title" className="flex items-center gap-2 text-2xl font-extrabold">
        <MessageCircle className="size-5 text-primary" aria-hidden />
        {t("npi.mag.comments.title", { count })}
      </h2>
      {isSignedIn ? (
        <form onSubmit={(e) => void submit(e)} className="mt-4">
          <label htmlFor="npi-comment" className="sr-only">
            {t("npi.mag.comments.label")}
          </label>
          <textarea
            id="npi-comment"
            value={body}
            maxLength={MAX}
            rows={3}
            onChange={(e) => setBody(e.target.value)}
            placeholder={t("npi.mag.comments.placeholder")}
            className="w-full border border-input bg-background p-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
          <div className="mt-2 flex items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">{t("npi.mag.comments.rules")}</p>
            <button
              type="submit"
              disabled={busy || body.trim().length < 2}
              className="h-10 shrink-0 bg-primary px-4 text-sm font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
            >
              {t("npi.mag.comments.post")}
            </button>
          </div>
        </form>
      ) : (
        <p className="mt-4 border border-border bg-card p-4 text-sm">
          {t("npi.mag.comments.signIn")}{" "}
          <Link to="/join" className="font-semibold text-primary hover:underline">
            {t("npi.mag.comments.signInCta")}
          </Link>
        </p>
      )}
      {loading ? (
        <div className="mt-6 h-20 animate-pulse bg-muted" aria-busy="true" />
      ) : items.length === 0 ? (
        <p className="mt-6 text-sm text-muted-foreground">{t("npi.mag.comments.empty")}</p>
      ) : (
        <ul className="mt-6 space-y-5">
          {items.map((c) => (
            <li key={c.id} className="border-l-2 border-primary pl-4">
              <CommentBody
                name={name(c.author)}
                ai={Boolean(c.author?.is_ai_participant)}
                at={when(c.created_at)}
                body={c.body}
                mine={c.author_id === profile?.id}
                onDelete={() => void remove(c.id)}
                deleteLabel={t("npi.mag.comments.delete")}
              />
              {c.replies.length > 0 && (
                <ul className="mt-3 space-y-3 pl-4">
                  {c.replies.map((r) => (
                    <li key={r.id} className="border-l border-border pl-3">
                      <CommentBody
                        name={name(r.author)}
                        ai={Boolean(r.author?.is_ai_participant)}
                        at={when(r.created_at)}
                        body={r.body}
                        mine={r.author_id === profile?.id}
                        onDelete={() => void remove(r.id)}
                        deleteLabel={t("npi.mag.comments.delete")}
                      />
                    </li>
                  ))}
                </ul>
              )}
              {isSignedIn &&
                (replyTo === c.id ? (
                  <form
                    className="mt-3 flex gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void post(reply, c.id).then((ok) => {
                        if (ok) {
                          setReply("");
                          setReplyTo(null);
                        }
                      });
                    }}
                  >
                    <label htmlFor={`reply-${c.id}`} className="sr-only">
                      {t("npi.mag.comments.replyLabel")}
                    </label>
                    <input
                      id={`reply-${c.id}`}
                      value={reply}
                      maxLength={MAX}
                      onChange={(e) => setReply(e.target.value)}
                      className="h-10 flex-1 border border-input bg-background px-3 text-sm"
                    />
                    <button
                      type="submit"
                      disabled={busy || reply.trim().length < 2}
                      className="h-10 bg-primary px-3 text-sm font-bold text-primary-foreground disabled:opacity-60"
                    >
                      {t("npi.mag.comments.reply")}
                    </button>
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => setReplyTo(c.id)}
                    className="mt-2 text-xs font-semibold text-primary hover:underline"
                  >
                    {t("npi.mag.comments.reply")}
                  </button>
                ))}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function CommentBody({
  name,
  ai,
  at,
  body,
  mine,
  onDelete,
  deleteLabel,
}: {
  name: string;
  ai: boolean;
  at: string;
  body: string;
  mine: boolean;
  onDelete: () => void;
  deleteLabel: string;
}) {
  return (
    <div>
      <div className="flex items-center gap-2 text-xs">
        <Monogram name={name} className="size-7 text-[10px]" />
        <span className="font-semibold">{name}</span>
        {ai && <AiTag />}
        <span className="text-muted-foreground tnum">{at}</span>
        {mine && (
          <button
            type="button"
            onClick={onDelete}
            className="ml-auto text-muted-foreground hover:text-destructive"
          >
            {deleteLabel}
          </button>
        )}
      </div>
      <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed">{body}</p>
    </div>
  );
}
