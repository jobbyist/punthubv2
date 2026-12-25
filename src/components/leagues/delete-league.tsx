import { useNavigate } from "@tanstack/react-router";
import { BellRing, CircleCheck, Gift, Link2Off, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { trackEvent } from "@/lib/analytics";
import {
  deleteLeague,
  fetchLeague,
  leagueErrorKey,
  leagueSizeBucket,
  showsMemberCount,
  type LeagueSummary,
} from "@/lib/leagues-data";

/** Same name, whatever the capitals and spacing. */
export function namesMatch(typed: string, name: string): boolean {
  const clean = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();
  return clean(typed) === clean(name);
}

/**
 * A captain deletes their own private league. The sheet says what goes and what stays. When other members would lose the
 * league too, the captain types its name first. The database checks who may delete; this only asks.
 */
export function DeleteLeague({ league }: { league: LeagueSummary }) {
  const { t } = useTranslation("leagues");
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  // Read again when the sheet opens: someone may have joined since the page loaded.
  const [members, setMembers] = useState(league.members);
  const shared = showsMemberCount(members);
  const ready = !shared || namesMatch(typed, league.name);

  async function remove() {
    if (!ready || busy) return;
    setBusy(true);
    try {
      await deleteLeague(league.id);
      trackEvent("league_deleted", { bucket: leagueSizeBucket(members) });
      toast.success(t("remove.done", { name: league.name }));
      void navigate({ to: "/leagues", replace: true });
    } catch (err) {
      toast.error(t(`errors.${leagueErrorKey(err instanceof Error ? err.message : "")}`));
      setBusy(false);
    }
  }

  const facts = shared
    ? [
        { icon: BellRing, text: t("remove.others", { count: members - 1 }) },
        { icon: CircleCheck, text: t("remove.keep") },
        { icon: Gift, text: t("remove.bonus") },
      ]
    : [
        { icon: Link2Off, text: t("remove.linkOff") },
        { icon: CircleCheck, text: t("remove.keepYou") },
      ];

  return (
    <section className="card-surface mt-6 p-5" aria-labelledby="delete-league-title">
      <h2 id="delete-league-title" className="text-base">
        {t("remove.title")}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">{t("remove.body")}</p>
      <Button
        variant="outline"
        className="mt-3 text-destructive hover:text-destructive"
        onClick={() => {
          setTyped("");
          setMembers(league.members);
          setOpen(true);
          fetchLeague(league.id)
            .then((l) => l && setMembers(l.members))
            .catch((e: unknown) => console.warn("league size unavailable", e));
        }}
      >
        <Trash2 className="size-4" aria-hidden /> {t("remove.open")}
      </Button>

      <Drawer open={open} onOpenChange={(next) => !busy && setOpen(next)}>
        <DrawerContent className="mx-auto max-h-[92dvh] w-full max-w-xl">
          <div className="overflow-y-auto pb-[max(1.5rem,env(safe-area-inset-bottom))]">
            <DrawerHeader className="px-5 pt-5 text-left">
              <DrawerTitle className="break-words text-2xl leading-tight">
                {t("remove.ask", { name: league.name })}
              </DrawerTitle>
              <DrawerDescription className="text-base">{t("remove.askBody")}</DrawerDescription>
            </DrawerHeader>
            <form
              className="px-5"
              onSubmit={(e) => {
                e.preventDefault();
                void remove();
              }}
            >
              <ul className="grid gap-3 rounded-2xl bg-surface p-4 text-sm">
                {facts.map(({ icon: Icon, text }) => (
                  <li key={text} className="flex gap-3">
                    <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                    <span>{text}</span>
                  </li>
                ))}
              </ul>
              {shared && (
                <>
                  <label htmlFor="delete-league-name" className="mt-5 block text-sm font-semibold">
                    {t("remove.type")}
                  </label>
                  <Input
                    id="delete-league-name"
                    value={typed}
                    onChange={(e) => setTyped(e.target.value)}
                    placeholder={league.name}
                    autoComplete="off"
                    className="mt-2 h-13 rounded-2xl text-base"
                  />
                </>
              )}
              <Button
                type="submit"
                variant="destructive"
                className="mt-5 h-13 w-full rounded-2xl text-base"
                disabled={!ready || busy}
              >
                {busy ? t("remove.busy") : t("remove.confirm")}
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="mt-2 h-13 w-full rounded-2xl text-base"
                disabled={busy}
                onClick={() => setOpen(false)}
              >
                {t("remove.cancel")}
              </Button>
            </form>
          </div>
        </DrawerContent>
      </Drawer>
    </section>
  );
}
