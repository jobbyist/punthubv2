import { useTranslation } from "react-i18next";

/** The published rules of the R500 OTT voucher draw. Linked from every draw promotion. */
export function DrawRules() {
  const { t } = useTranslation("feedback");
  return (
    <section id="draw-rules" className="card-surface mt-8 p-5 sm:p-7">
      <h2 className="text-xl font-bold">{t("drawRules.title")}</h2>
      <p className="rounded-2xl mt-3 border border-border bg-muted/40 p-3 text-sm font-semibold">
        {t("drawRules.closed")}
      </p>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-muted-foreground">
        {(t("drawRules.items", { returnObjects: true }) as string[]).map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  );
}
