import type { SupabaseClient } from "@supabase/supabase-js";
import { Link2, Share2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { useSession } from "@/components/session";
import { supabase } from "@/integrations/supabase/client";
import { trackEvent } from "@/lib/analytics";
import { cn } from "@/lib/utils";

const db = supabase as unknown as SupabaseClient;

/** Same six reactions as community posts (social_reactions), shown all at once in the magazine style. */
export const NPI_REACTIONS = [
  { value: "like", emoji: "👍" },
  { value: "love", emoji: "❤️" },
  { value: "haha", emoji: "😂" },
  { value: "wow", emoji: "😮" },
  { value: "sad", emoji: "😢" },
  { value: "angry", emoji: "😡" },
] as const;
type Reaction = (typeof NPI_REACTIONS)[number]["value"];
type Row = { id: string; user_id: string; reaction: Reaction };

export function NpiReactions({
  issueId,
  volume,
  slug,
}: {
  issueId: string;
  volume: number;
  slug: string;
}) {
  const { t } = useTranslation("common");
  const { profile, isSignedIn } = useSession();
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data } = await db
      .from("social_reactions")
      .select("id, user_id, reaction")
      .eq("target_type", "npi_issue")
      .eq("target_id", issueId);
    setRows((data ?? []) as Row[]);
  }, [issueId]);

  useEffect(() => {
    void load();
  }, [load]);

  const counts = useMemo(() => {
    const m = new Map<Reaction, number>();
    for (const r of rows) m.set(r.reaction, (m.get(r.reaction) ?? 0) + 1);
    return m;
  }, [rows]);
  const mine = rows.find((r) => r.user_id === profile?.id);

  async function react(value: Reaction) {
    if (!isSignedIn || !profile?.id) {
      toast.error(t("npi.mag.react.signIn"));
      return;
    }
    if (busy) return;
    setBusy(true);
    const res =
      mine?.reaction === value
        ? await db.from("social_reactions").delete().eq("id", mine.id)
        : mine
          ? await db.from("social_reactions").update({ reaction: value }).eq("id", mine.id)
          : await db.from("social_reactions").insert({
              target_type: "npi_issue",
              target_id: issueId,
              user_id: profile.id,
              reaction: value,
            });
    if (res.error) toast.error(t("npi.mag.react.failed"));
    else trackEvent("npi_reacted", { volume, slug, action: value });
    await load();
    setBusy(false);
  }

  return (
    <div>
      <p className="text-sm font-bold">{t("npi.mag.react.title")}</p>
      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label={t("npi.mag.react.title")}>
        {NPI_REACTIONS.map((r) => {
          const on = mine?.reaction === r.value;
          return (
            <button
              key={r.value}
              type="button"
              disabled={busy}
              aria-pressed={on}
              aria-label={t(`npi.mag.react.${r.value}`, { count: counts.get(r.value) ?? 0 })}
              onClick={() => void react(r.value)}
              className={cn(
                "inline-flex h-10 items-center gap-1.5 border px-3 text-sm font-semibold transition-colors",
                on
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border hover:border-primary/50",
              )}
            >
              <span aria-hidden className="text-lg leading-none">
                {r.emoji}
              </span>
              <span className="tnum">{counts.get(r.value) ?? 0}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function NpiShare({
  title,
  text,
  url,
  volume,
  slug,
}: {
  title: string;
  text: string;
  url: string;
  volume: number;
  slug: string;
}) {
  const { t } = useTranslation("common");
  const [native, setNative] = useState(false);
  useEffect(
    () => setNative(typeof navigator !== "undefined" && typeof navigator.share === "function"),
    [],
  );
  const enc = encodeURIComponent;
  const shared = (channel: string) => trackEvent("npi_shared", { volume, slug, channel });
  const links: [string, string, string][] = [
    ["whatsapp", t("npi.mag.share.whatsapp"), `https://wa.me/?text=${enc(`${title} ${url}`)}`],
    ["x", t("npi.mag.share.x"), `https://x.com/intent/tweet?text=${enc(title)}&url=${enc(url)}`],
    [
      "facebook",
      t("npi.mag.share.facebook"),
      `https://www.facebook.com/sharer/sharer.php?u=${enc(url)}`,
    ],
    [
      "linkedin",
      t("npi.mag.share.linkedin"),
      `https://www.linkedin.com/sharing/share-offsite/?url=${enc(url)}`,
    ],
    [
      "email",
      t("npi.mag.share.email"),
      `mailto:?subject=${enc(title)}&body=${enc(`${text}\n\n${url}`)}`,
    ],
  ];
  return (
    <div>
      <p className="text-sm font-bold">{t("npi.mag.share.title")}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {native && (
          <button
            type="button"
            onClick={() => {
              shared("native");
              void navigator.share({ title, text, url }).catch(() => undefined);
            }}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-ink px-3 text-sm font-semibold text-ink-foreground"
          >
            <Share2 className="size-4" aria-hidden /> {t("npi.mag.share.native")}
          </button>
        )}
        {links.map(([channel, label, href]) => (
          <a
            key={channel}
            href={href}
            target={channel === "email" ? undefined : "_blank"}
            rel="noreferrer noopener"
            onClick={() => shared(channel)}
            className="inline-flex h-10 items-center border border-border px-3 text-sm font-semibold hover:border-primary/50 hover:text-primary"
          >
            {label}
          </a>
        ))}
        <button
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(url);
              toast.success(t("npi.mag.share.copied"));
              shared("copy");
            } catch {
              /* clipboard unavailable */
            }
          }}
          className="inline-flex h-10 items-center gap-1.5 border border-border px-3 text-sm font-semibold hover:border-primary/50 hover:text-primary"
        >
          <Link2 className="size-4" aria-hidden /> {t("npi.mag.share.copy")}
        </button>
      </div>
    </div>
  );
}
