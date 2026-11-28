import { Link } from "@tanstack/react-router";
import { CalendarCheck, Lock, ShieldCheck, Trophy, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Stagger, StaggerItem } from "@/components/motion/kit";
import { useSession } from "@/components/session";
import { useUserContext } from "@/components/user-context";

const STEPS: { key: "pick" | "lock" | "prove"; icon: LucideIcon }[] = [
  { key: "pick", icon: CalendarCheck },
  { key: "lock", icon: Lock },
  { key: "prove", icon: Trophy },
];

/** True for a signed-out visitor who opened the installed app: they chose to install, so we lead with joining. */
export function useGuestApp(): boolean {
  const { profile } = useSession();
  const ctx = useUserContext();
  return ctx.ready && ctx.isStandalone && !profile;
}

/**
 * Shown under the Discover hero to signed-out visitors in the installed app (the PWA start page): what Puntr does
 * in three steps, the three reassurances that matter before signing up, and a way back in for returning members.
 */
export function GuestStart() {
  const { t } = useTranslation("predictions");
  const guestApp = useGuestApp();
  if (!guestApp) return null;
  return (
    <section aria-labelledby="guest-start-title" className="mb-8">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2
          id="guest-start-title"
          className="text-sm font-semibold uppercase tracking-wide text-muted-foreground"
        >
          {t("discover.guestStart.label")}
        </h2>
        <ul className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
          {(["free", "noCard", "age"] as const).map((k) => (
            <li
              key={k}
              className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-2.5 py-1"
            >
              <ShieldCheck className="size-3 text-primary" aria-hidden />
              {t(`discover.guestStart.chips.${k}`)}
            </li>
          ))}
        </ul>
      </div>
      <Stagger as="ol" className="grid gap-2.5 sm:grid-cols-3">
        {STEPS.map(({ key, icon: Icon }, i) => (
          <StaggerItem as="li" key={key} className="card-surface flex items-start gap-3 p-4">
            <span className="relative grid size-10 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary">
              <Icon className="size-5" aria-hidden />
              <span className="absolute -right-1.5 -top-1.5 grid size-4 place-items-center rounded-full bg-ink text-[9px] font-extrabold text-ink-foreground">
                {i + 1}
              </span>
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-bold">
                {t(`discover.guestStart.steps.${key}.title`)}
              </span>
              <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">
                {t(`discover.guestStart.steps.${key}.body`)}
              </span>
            </span>
          </StaggerItem>
        ))}
      </Stagger>
      <p className="mt-3 text-xs text-muted-foreground">
        {t("discover.guestStart.signInHint")}{" "}
        <Link
          to="/join"
          search={{ mode: "signin" }}
          className="font-semibold text-primary hover:underline"
        >
          {t("discover.guestStart.signIn")}
        </Link>
      </p>
    </section>
  );
}
