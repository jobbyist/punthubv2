import { PageArt } from "@/components/motion/page-art";
import { useTranslation } from "react-i18next";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Bot, Newspaper, PenLine, Wrench } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { useAsync } from "@/hooks/use-async";
import { usePuntPicksPublic } from "@/hooks/use-puntpicks-public";
import { headT } from "@/lib/i18n/head";
import { getPuntAiStatus } from "@/lib/punt-ai-member.functions";
import { SLIP_AI_CREDITS } from "@/lib/slips/limits";
import { BetslipBuilderMark, BetslipConverterMark } from "@/components/feature/feature-logo";
import { BUILDER, builderReleased } from "@/lib/slips/builder";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/tools")({
  head: ({ match }) => {
    const t = headT(match.context.locale, "pages");
    return {
      links: [{ rel: "canonical", href: "https://puntr.co.za/tools" }],
      meta: [
        { title: t("tools.meta.title") },
        {
          name: "description",
          content: t(
            builderReleased(Date.now()) ? "tools.meta.descriptionLive" : "tools.meta.description",
          ),
        },
      ],
    };
  },
  component: ToolsPage,
});

const TOOLS = [
  { key: "converter", icon: BetslipConverterMark, access: "freeAndPaid" },
  { key: "chat", icon: Bot, access: "paid" },
  { key: "puntpicks", icon: PenLine, access: "paid" },
  { key: "builder", icon: BetslipBuilderMark, access: "soon" },
] as const;

type ToolKey = (typeof TOOLS)[number]["key"];

function ToolAction({
  tool,
  chatOn,
  builderOn,
}: {
  tool: ToolKey;
  chatOn: boolean;
  builderOn: boolean;
}) {
  const { t } = useTranslation("pages");
  if (tool === "builder")
    return builderOn ? (
      <Button asChild size="sm">
        <Link to="/betslip-builder">
          {t("tools.items.builder.cta")} <ArrowRight className="size-4" />
        </Link>
      </Button>
    ) : null;
  if (tool === "puntpicks")
    return (
      <Button asChild size="sm">
        <Link to="/puntpicks">
          {t("tools.items.puntpicks.cta")} <ArrowRight className="size-4" />
        </Link>
      </Button>
    );
  if (tool === "chat" && !chatOn) return null;
  return (
    <Button asChild size="sm">
      {tool === "converter" ? (
        <Link to="/betslip-converter">
          {t("tools.items.converter.cta")} <ArrowRight className="size-4" />
        </Link>
      ) : (
        <Link to="/punt-ai">
          {t("tools.items.chat.cta")} <ArrowRight className="size-4" />
        </Link>
      )}
    </Button>
  );
}

function ToolsPage() {
  const { t } = useTranslation("pages");
  const ai = useAsync(() => getPuntAiStatus(), []);
  const chatOn = ai.data?.enabled !== false;
  // Set after mount so the server and first client render match.
  const [released, setReleased] = useState(false);
  useEffect(() => setReleased(builderReleased(Date.now())), []);
  const builderOn = released;
  const puntPicksOn = usePuntPicksPublic();
  return (
    <AppShell>
      <div className="mx-auto max-w-[1100px] py-4 sm:py-8">
        <div className="flex items-center gap-8">
          <div className="puntr-rise min-w-0 max-w-2xl flex-1">
            <span className="rounded-full inline-flex items-center gap-2 border border-primary/30 bg-primary-soft px-3 py-1 text-xs font-bold text-primary">
              <Wrench className="size-3.5" /> {t("tools.eyebrow")}
            </span>
            <h1 className="mt-5 text-4xl font-extrabold tracking-tight sm:text-5xl">
              {t("tools.title1")} <span className="text-primary">{t("tools.title2")}</span>
            </h1>
            <p className="mt-4 text-base leading-relaxed text-muted-foreground sm:text-lg">
              {t("tools.lead")}
            </p>
          </div>
          <PageArt kind="radar" className="hidden h-44 w-72 shrink-0 md:block" />
        </div>
        <div className="mt-9 grid gap-4 md:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(16rem,1fr))]">
          {TOOLS.filter(
            (tool) =>
              (tool.key !== "builder" || released) && (tool.key !== "puntpicks" || puntPicksOn),
          ).map((tool) => (
            <article
              key={tool.key}
              className="card-surface card-interactive flex h-full flex-col p-5 sm:p-6"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="rounded-xl grid size-11 place-items-center bg-primary-soft text-primary">
                  <tool.icon className="size-5" />
                </span>
                <span className="rounded-full border border-primary/30 bg-primary-soft px-2 py-1 text-xs font-bold text-primary">
                  {t(`tools.access.${tool.key === "builder" && released ? "paid" : tool.access}`)}
                </span>
              </div>
              <h2 className="mt-5 text-lg font-bold leading-snug">
                {t(`tools.items.${tool.key}.name`)}
              </h2>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">
                {t(
                  `tools.items.${tool.key}.${tool.key === "builder" && released ? "descriptionLive" : "description"}`,
                  { cost: SLIP_AI_CREDITS, builderCost: BUILDER.credits },
                )}
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                <span className="text-xs font-semibold text-muted-foreground">
                  {t(
                    `tools.status.${tool.key === "builder" ? (released ? "live" : "date") : tool.key === "chat" && !chatOn ? "off" : "live"}`,
                  )}
                </span>
                <ToolAction tool={tool.key} chatOn={chatOn} builderOn={builderOn} />
              </div>
            </article>
          ))}
        </div>
        <section className="rounded-2xl mt-7 flex flex-col gap-4 border border-border bg-card p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="flex items-start gap-3">
            <span className="rounded-xl grid size-10 shrink-0 place-items-center bg-primary-soft text-primary">
              <Newspaper className="size-5" aria-hidden />
            </span>
            <div>
              <h2 className="font-bold">{t("tools.npi.title")}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{t("tools.npi.body")}</p>
            </div>
          </div>
          <Button asChild variant="outline" className="shrink-0">
            <Link to="/no-punt-intended">
              {t("tools.npi.cta")} <ArrowRight className="size-4" />
            </Link>
          </Button>
        </section>
        <section className="rounded-2xl mt-4 flex flex-col gap-4 border border-border bg-card p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <h2 className="font-bold">{t("tools.pro.title")}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{t("tools.pro.body")}</p>
          </div>
          <Button asChild className="shrink-0">
            <Link to="/pricing">
              {t("tools.pro.cta")} <ArrowRight className="size-4" />
            </Link>
          </Button>
        </section>
        <p className="mt-6 text-xs leading-relaxed text-muted-foreground">{t("tools.fine")}</p>
      </div>
    </AppShell>
  );
}
