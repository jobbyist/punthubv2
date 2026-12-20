import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowUpRight, KeyRound, Users } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LEAGUE_CODE } from "@/lib/leagues-data";

export function FantasyLeagueEntry() {
  const { t } = useTranslation("fantasy-arena");
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const [invalid, setInvalid] = useState(false);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const clean = code.trim().toUpperCase();
    if (!LEAGUE_CODE.test(clean)) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    void navigate({ to: "/l/$code", params: { code: clean } });
  }

  return (
    <section className="card-surface p-5 sm:p-7" aria-labelledby="arena-leagues-title">
      <div className="flex items-center gap-2 text-primary">
        <Users className="size-4" aria-hidden />
        <p className="text-xs font-extrabold uppercase tracking-[0.18em]">{t("participation.eyebrow")}</p>
      </div>
      <div className="mt-3 grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(260px,0.8fr)] md:items-end">
        <div>
          <h2 id="arena-leagues-title" className="text-xl font-black sm:text-2xl">{t("participation.title")}</h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">{t("participation.body")}</p>
          <Button asChild className="mt-4">
            <Link to="/leagues">
              {t("participation.explore")}
              <ArrowUpRight className="ml-2 size-4" aria-hidden />
            </Link>
          </Button>
        </div>
        <form onSubmit={submit} className="rounded-xl border border-border bg-muted/30 p-4">
          <label htmlFor="arena-invite-code" className="text-sm font-semibold">{t("participation.codeLabel")}</label>
          <div className="mt-2 flex gap-2">
            <Input
              id="arena-invite-code"
              value={code}
              onChange={(event) => {
                setCode(event.target.value.replace(/[^a-z0-9]/gi, "").slice(0, 7));
                if (invalid) setInvalid(false);
              }}
              placeholder={t("participation.codePlaceholder")}
              autoComplete="off"
              aria-invalid={invalid}
              aria-describedby={invalid ? "arena-code-error" : undefined}
              className="min-w-0 uppercase tracking-[0.18em]"
            />
            <Button type="submit" disabled={code.trim().length !== 7}>
              <KeyRound className="mr-1.5 size-4" aria-hidden />
              {t("participation.join")}
            </Button>
          </div>
          {invalid && <p id="arena-code-error" role="alert" className="mt-2 text-xs text-destructive">{t("participation.codeError")}</p>}
          <p className="mt-2 text-xs text-muted-foreground">{t("participation.codeHint")}</p>
        </form>
      </div>
    </section>
  );
}
