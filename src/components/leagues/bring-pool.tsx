import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowRightLeft, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { RgNotice } from "@/components/rg-notice";
import { useSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { trackEvent } from "@/lib/analytics";
import { leagueErrorKey, trackLeagueLimitHit } from "@/lib/leagues-data";
import {
  createPoolLeague,
  poolErrorKey,
  poolInviteUrl,
  POOL_COMPETITIONS,
  POOL_ORIGINS,
  POOL_SIZES,
  type PoolCompetitionKey,
  type PoolOrigin,
  type PoolSize,
} from "@/lib/pool-move";
import { whatsappUrl } from "@/lib/referral";
import { cn } from "@/lib/utils";

/**
 * "Bring your pool" entry point. Signed-in members open the sheet; visitors go to sign-up and come back to /pools
 * with the sheet open. `surface` names the placement for analytics (never ids or personal data).
 */
export function BringPoolButton({
  surface,
  variant = "default",
  size = "default",
  className,
  children,
}: {
  surface: string;
  variant?: "default" | "outline" | "link" | "secondary";
  size?: "default" | "sm" | "lg";
  className?: string;
  children?: ReactNode;
}) {
  const { t } = useTranslation("pools");
  const { user } = useSession();
  const [open, setOpen] = useState(false);
  const label = children ?? (
    <>
      <ArrowRightLeft className="size-4" aria-hidden /> {t("button")}
    </>
  );

  if (!user) {
    return (
      <Button asChild variant={variant} size={size} className={className}>
        <Link to="/join" search={{ next: "/pools?start=1", mode: "create" }}>
          {label}
        </Link>
      </Button>
    );
  }
  return (
    <>
      <Button
        type="button"
        variant={variant}
        size={size}
        className={className}
        onClick={() => {
          trackEvent("pool_move_opened", { surface });
          setOpen(true);
        }}
      >
        {label}
      </Button>
      <BringPoolSheet open={open} onOpenChange={setOpen} surface={surface} />
    </>
  );
}

function Chip({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "border px-3 py-2 text-left text-sm transition-colors",
        selected
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-background hover:border-primary",
      )}
    >
      {children}
    </button>
  );
}

export function BringPoolSheet({
  open,
  onOpenChange,
  surface,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  surface: string;
}) {
  const { t } = useTranslation("pools");
  const { t: tl } = useTranslation("leagues");
  const { t: tc } = useTranslation("common");
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [origin, setOrigin] = useState<PoolOrigin | null>(null);
  const [size, setSize] = useState<PoolSize | null>(null);
  const [competitions, setCompetitions] = useState<PoolCompetitionKey[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clean = name.trim();
  const ready = clean.length >= 3 && clean.length <= 30 && origin !== null && size !== null;

  function toggleCompetition(key: PoolCompetitionKey) {
    setCompetitions((c) => (c.includes(key) ? c.filter((k) => k !== key) : [...c, key]));
  }

  async function submit() {
    if (!ready || busy || !origin || !size) return;
    setBusy(true);
    setError(null);
    // Open the WhatsApp tab inside the tap, so the browser doesn't block it once the league exists.
    let tab: Window | null = null;
    try {
      tab = window.open("", "_blank");
    } catch {
      tab = null;
    }
    try {
      const league = await createPoolLeague({ name: clean, origin, size, competitions });
      trackEvent("pool_move_created", {
        source: origin,
        variant: size,
        count: competitions.length,
        surface,
      });
      const text = t("message.move", { name: clean, url: poolInviteUrl(league.code, "move") });
      const url = whatsappUrl(text);
      if (tab) {
        tab.location.href = url;
        trackEvent("pool_move_shared", { channel: "whatsapp", kind: "move", surface });
      }
      onOpenChange(false);
      void navigate({ to: "/leagues/$leagueId", params: { leagueId: league.id } });
    } catch (err) {
      tab?.close();
      const message = err instanceof Error ? err.message : "";
      const poolKey = poolErrorKey(message);
      const key = poolKey ?? leagueErrorKey(message);
      trackEvent("pool_move_failed", { error_code: key });
      if (!poolKey) trackLeagueLimitHit(key, "create");
      setError(poolKey ? t(`errors.${poolKey}`) : tl(`errors.${key}`));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange} shouldScaleBackground={false} autoFocus>
      <DrawerContent
        className="z-[70] mx-auto flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden outline-none"
        aria-describedby="bring-pool-desc"
      >
        <DrawerHeader className="relative shrink-0 border-b border-border px-5 pb-4 pt-3 text-left">
          <DrawerTitle className="font-display text-xl font-extrabold">
            {t("sheet.title")}
          </DrawerTitle>
          <DrawerDescription id="bring-pool-desc" className="text-sm text-muted-foreground">
            {t("sheet.description")}
          </DrawerDescription>
          <DrawerClose
            className="absolute right-4 top-3 grid size-9 place-items-center text-muted-foreground hover:text-foreground"
            aria-label={tc("action.close")}
          >
            <X className="size-5" aria-hidden />
          </DrawerClose>
        </DrawerHeader>

        <form
          className="flex-1 space-y-5 overflow-y-auto px-5 py-4"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <div>
            <label htmlFor="pool-name" className="block text-sm font-semibold">
              {t("sheet.name")}
            </label>
            <Input
              id="pool-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("sheet.placeholder")}
              minLength={3}
              maxLength={30}
              required
              className="mt-1"
            />
          </div>

          <fieldset>
            <legend className="text-sm font-semibold">{t("origin.label")}</legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {POOL_ORIGINS.map((o) => (
                <Chip key={o} selected={origin === o} onClick={() => setOrigin(o)}>
                  {t(`origin.${o}`)}
                </Chip>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="text-sm font-semibold">{t("size.label")}</legend>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {POOL_SIZES.map((s) => (
                <Chip key={s} selected={size === s} onClick={() => setSize(s)}>
                  {t(`size.${s}`)}
                </Chip>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="text-sm font-semibold">{t("competitions.label")}</legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              {POOL_COMPETITIONS.map((c) => (
                <Chip
                  key={c.key}
                  selected={competitions.includes(c.key)}
                  onClick={() => toggleCompetition(c.key)}
                >
                  {t(`competitions.${c.key}`)}
                </Chip>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">{t("competitions.hint")}</p>
          </fieldset>

          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}

          <Button type="submit" className="w-full" disabled={!ready || busy}>
            {busy ? t("sheet.busy") : t("sheet.submit")}
          </Button>
          <p className="text-xs text-muted-foreground">{t("sheet.note")}</p>
          <RgNotice variant="compact" />
        </form>
      </DrawerContent>
    </Drawer>
  );
}
