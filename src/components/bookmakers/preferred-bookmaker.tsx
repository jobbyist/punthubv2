import { Check, Star } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import { bookmakerDirectory } from "@/lib/bookmaker-directory";
import { savePreferredBookmaker, usePreferredBookmaker } from "@/lib/preferred-bookmaker";

type Surface = "directory" | "profile" | "account";

function useSave(userId: string | undefined, surface: Surface) {
  const { t } = useTranslation("bookmakers");
  return async (slug: string | null) => {
    if (!userId) return;
    if (await savePreferredBookmaker(userId, slug, surface)) toast.success(t("preferred.saved"));
    else toast.error(t("preferred.error"));
  };
}

/** Signed-in members only. Sits above the card's stretched link. */
export function SetPreferredBookmaker({
  slug,
  surface,
  className = "",
}: {
  slug: string;
  surface: Surface;
  className?: string;
}) {
  const { t } = useTranslation("bookmakers");
  const { user } = useSession();
  const current = usePreferredBookmaker(user?.id);
  const save = useSave(user?.id, surface);
  if (!user) return null;
  const chosen = current === slug;
  return (
    <div className={`relative z-10 ${className}`}>
      <Button
        type="button"
        size="sm"
        variant={chosen ? "default" : "outline"}
        aria-pressed={chosen}
        onClick={() => void save(chosen ? null : slug)}
      >
        {chosen ? (
          <Check className="size-4" aria-hidden />
        ) : (
          <Star className="size-4" aria-hidden />
        )}
        {t(chosen ? "preferred.current" : "preferred.set")}
      </Button>
    </div>
  );
}

export function PreferredBookmakerSelect({ userId }: { userId: string }) {
  const { t } = useTranslation("bookmakers");
  const current = usePreferredBookmaker(userId);
  const save = useSave(userId, "account");
  return (
    <section id="preferred-bookmaker" className="card-surface mt-6 p-5">
      <label htmlFor="preferred-bookmaker-select" className="font-display text-lg font-bold">
        {t("preferred.title")}
      </label>
      <p className="mt-1 text-xs text-muted-foreground">{t("preferred.body")}</p>
      <select
        id="preferred-bookmaker-select"
        value={current ?? ""}
        onChange={(e) => void save(e.target.value || null)}
        className="rounded-2xl mt-3 h-11 w-full max-w-sm border border-input bg-background px-2 text-sm"
      >
        <option value="">{t("preferred.none")}</option>
        {bookmakerDirectory.map((b) => (
          <option key={b.slug} value={b.slug}>
            {b.name}
            {b.licenceType === "offshore" ? ` (${t("preferred.offshore")})` : ""}
          </option>
        ))}
      </select>
    </section>
  );
}
