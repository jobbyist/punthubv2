import { useTranslation } from "react-i18next";

/** Shown on a fixture that was not played: why, and the independent sources that say so. Picks on it are void. */
export function NotPlayedNote({
  reason,
  sources,
}: {
  reason: string | null | undefined;
  sources: string[] | null | undefined;
}) {
  const { t } = useTranslation("match");
  if (!reason) return null;
  const links = (sources ?? []).filter((s) => /^https:\/\//.test(s));
  const host = (url: string) => {
    try {
      return new URL(url).hostname.replace(/^www\./, "");
    } catch {
      return url;
    }
  };
  return (
    <section
      aria-label={t("notPlayed.title")}
      className="rounded-2xl mt-4 border border-border bg-muted/40 p-4 text-sm"
    >
      <h2 className="font-display text-sm font-bold">{t("notPlayed.title")}</h2>
      <p className="mt-1">{reason}</p>
      <p className="mt-1 text-muted-foreground">{t("notPlayed.picksVoid")}</p>
      {links.length > 0 && (
        <p className="mt-2 text-xs text-muted-foreground">
          {t("notPlayed.sources")}:{" "}
          {links.map((url, i) => (
            <span key={url}>
              {i > 0 && ", "}
              <a href={url} target="_blank" rel="noopener noreferrer" className="underline">
                {host(url)}
              </a>
            </span>
          ))}
        </p>
      )}
    </section>
  );
}
