import type { SupabaseClient } from "@supabase/supabase-js";
import { Link } from "@tanstack/react-router";
import { ArrowRight, BellRing, Check } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { trackEvent } from "@/lib/analytics";
import { enablePushNotifications, supportsWebPush } from "@/lib/push-notifications";

const db = () => supabase as unknown as SupabaseClient;

/** Guests are invited to join; members can ask to be told when the feature is released. */
export function NotifyMeButton({
  feature,
  ctaLabel,
  doneLabel,
  className,
}: {
  feature: "fantasy_arena";
  ctaLabel?: string;
  doneLabel?: string;
  className?: string;
}) {
  const { t } = useTranslation("common");
  const { profile } = useSession();
  const [asked, setAsked] = useState(false);
  const [busy, setBusy] = useState(false);
  const userId = profile?.id;

  useEffect(() => {
    setAsked(false);
    if (!userId) return;
    let live = true;
    void db()
      .from("feature_interest")
      .select("feature")
      .eq("user_id", userId)
      .eq("feature", feature)
      .maybeSingle()
      .then(({ data }) => live && setAsked(Boolean(data)));
    return () => {
      live = false;
    };
  }, [userId, feature]);

  if (!userId)
    return (
      <Button asChild size="lg" className={className}>
        <Link to="/join" search={{ next: "/fantasy-arena" }}>
          {ctaLabel ?? t("notifyMe.join")} <ArrowRight className="ml-2 size-4" aria-hidden />
        </Link>
      </Button>
    );

  const ask = async () => {
    setBusy(true);
    try {
      const { error } = await db().from("feature_interest").insert({ user_id: userId, feature });
      if (error && error.code !== "23505") {
        toast.error(t("notifyMe.error"));
        return;
      }
      setAsked(true);
      trackEvent("feature_interest", { feature });
      toast.success(t("notifyMe.saved"));
      // The tap is the member's request, so the browser may ask about push now. Email and in-app work without it.
      if (supportsWebPush() && Notification.permission === "default")
        await enablePushNotifications("pwa_prompt").catch(() => undefined);
    } catch {
      toast.error(t("notifyMe.error"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button size="lg" className={className} disabled={busy || asked} onClick={() => void ask()}>
      {asked ? (
        <Check className="mr-2 size-4" aria-hidden />
      ) : (
        <BellRing className="mr-2 size-4" aria-hidden />
      )}
      {asked ? (doneLabel ?? t("notifyMe.done")) : (ctaLabel ?? t("notifyMe.cta"))}
    </Button>
  );
}
