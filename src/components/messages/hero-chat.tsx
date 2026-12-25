import { useTranslation } from "react-i18next";

/** The Messages page's own graphic: an example chat that arrives bubble by bubble. Decoration, labelled as an example. */
const LINES = [
  { key: "one", mine: false },
  { key: "two", mine: true },
  { key: "three", mine: false },
] as const;

export function HeroChat() {
  const { t } = useTranslation("messages");
  return (
    <figure className="rounded-2xl bg-pitch-raised p-4 sm:p-5">
      <figcaption className="text-[13px] font-semibold text-pitch-muted">
        {t("hero.example")}
      </figcaption>
      <ul className="mt-3 grid gap-2">
        {LINES.map((l, i) => (
          <li key={l.key} className={l.mine ? "flex justify-end" : "flex"}>
            <span
              className={`puntr-pop max-w-[85%] px-4 py-2.5 text-[15px] leading-snug ${
                l.mine
                  ? "origin-bottom-right rounded-[1.25rem] rounded-br-md bg-volt font-semibold text-volt-ink"
                  : "origin-bottom-left rounded-[1.25rem] rounded-bl-md bg-secondary text-white"
              }`}
              style={{ animationDelay: `${400 + i * 650}ms` }}
            >
              {t(`hero.chat.${l.key}`)}
            </span>
          </li>
        ))}
      </ul>
    </figure>
  );
}
