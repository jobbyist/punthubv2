import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { FOUNDING_CAP } from "@/lib/flags";

export const WELCOME_FLAG = "puntr:welcome";
const COLOURS = ["bg-primary", "bg-ink", "bg-primary-soft"];

/** One celebration on the first arrival at Discover after sign-up: a toast and a short fall of confetti. */
export function WelcomeCelebration() {
  const { t } = useTranslation("auth");
  const [on, setOn] = useState(false);

  useEffect(() => {
    let flag: string | null = null;
    try {
      flag = window.sessionStorage.getItem(WELCOME_FLAG);
      window.sessionStorage.removeItem(WELCOME_FLAG);
    } catch {
      return;
    }
    if (flag === null) return;
    const number = Number(flag);
    toast.success(t("join.welcomeToast.title"), {
      description:
        number > 0
          ? t("join.done.founding", { number, cap: FOUNDING_CAP })
          : t("join.welcomeToast.body"),
      duration: 8000,
    });
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setOn(true);
    window.setTimeout(() => setOn(false), 3500);
  }, [t]);

  if (!on) return null;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[90] overflow-hidden">
      {Array.from({ length: 70 }, (_, i) => (
        <span
          key={i}
          className={`puntr-confetti absolute top-0 h-3 w-1.5 ${COLOURS[i % COLOURS.length]}`}
          style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 12) * 90}ms` }}
        />
      ))}
    </div>
  );
}
