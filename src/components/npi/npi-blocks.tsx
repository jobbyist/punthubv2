import { Fragment } from "react";
import { useTranslation } from "react-i18next";

import { NpiFeatureCard } from "@/components/npi/npi-feature-card";
import { parseInline } from "@/lib/newsroom-inline";
import type { NpiBlock } from "@/lib/npi-issue";
import { cn } from "@/lib/utils";

/** Plain text with `[label](/path)` site links and `**bold**`; never HTML. */
export function Inline({ text }: { text: string }) {
  return (
    <>
      {parseInline(text).map((tok, i) =>
        tok.type === "link" ? (
          <a
            key={i}
            href={tok.href}
            className="font-semibold text-primary underline-offset-2 hover:underline"
          >
            {tok.text}
          </a>
        ) : tok.type === "strong" ? (
          <strong key={i}>{tok.text}</strong>
        ) : (
          <Fragment key={i}>{tok.text}</Fragment>
        ),
      )}
    </>
  );
}

const TONE: Record<"key" | "myth" | "try" | "care", string> = {
  key: "border-primary bg-primary/[0.06]",
  myth: "border-ink bg-muted/60",
  try: "border-primary bg-card",
  care: "border-primary bg-primary/[0.06]",
};

export function NpiBlockView({
  block,
  slug = "",
  position = "",
}: {
  block: NpiBlock;
  /** The issue and the spot in it, for the feature cards' click events. */
  slug?: string;
  position?: string;
}) {
  const { t } = useTranslation("common");
  switch (block.type) {
    case "p":
      return (
        <p className="text-[17px] leading-[1.75]">
          <Inline text={block.text} />
        </p>
      );
    case "h3":
      return <h3 className="pt-2 text-xl font-extrabold">{block.text}</h3>;
    case "list": {
      const Tag = block.ordered ? "ol" : "ul";
      return (
        <Tag
          className={cn(
            "space-y-2 pl-6 text-[17px] leading-[1.7]",
            block.ordered ? "list-decimal" : "list-disc",
          )}
        >
          {block.items.map((it, i) => (
            <li key={i} className="pl-1 marker:font-bold marker:text-primary">
              <Inline text={it} />
            </li>
          ))}
        </Tag>
      );
    }
    case "table":
      return (
        <figure className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm tnum">
            <caption className="mb-2 caption-top text-left text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">
              {block.caption}
            </caption>
            <thead>
              <tr className="bg-ink text-ink-foreground">
                {block.head.map((h) => (
                  <th key={h} scope="col" className="px-3 py-2 font-bold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((r, i) => (
                <tr key={i} className="border-b border-border even:bg-muted/40">
                  {r.map((c, j) => (
                    <td key={j} className={cn("px-3 py-2", j === 0 && "font-semibold")}>
                      {c}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </figure>
      );
    case "quote":
      return (
        <blockquote className="my-8 border-y-4 border-primary py-6">
          <p className="font-display text-2xl font-extrabold leading-tight sm:text-3xl">
            <span aria-hidden className="text-primary">
              “
            </span>
            {block.text}
            <span aria-hidden className="text-primary">
              ”
            </span>
          </p>
        </blockquote>
      );
    case "callout":
      return (
        <aside className={cn("border-l-4 p-5", TONE[block.tone])}>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
            {t(`npi.mag.callout.${block.tone}`)}
          </p>
          <p className="mt-1 text-lg font-extrabold leading-snug">{block.title}</p>
          {block.items.length === 1 ? (
            <p className="mt-2 text-[15px] leading-relaxed">
              <Inline text={block.items[0] ?? ""} />
            </p>
          ) : (
            <ul className="mt-2 space-y-1.5 text-[15px] leading-relaxed">
              {block.items.map((it, i) => (
                <li key={i} className="flex gap-2">
                  <span aria-hidden className="mt-2 size-1.5 shrink-0 bg-primary" />
                  <span>
                    <Inline text={it} />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </aside>
      );
    case "image":
      return (
        <figure className="my-2">
          <img
            src={block.src}
            alt={block.alt}
            loading="lazy"
            decoding="async"
            width={1200}
            height={630}
            className="h-auto w-full border border-border"
          />
        </figure>
      );
    case "feature":
      return (
        <NpiFeatureCard feature={block.feature} text={block.text} slug={slug} position={position} />
      );
  }
}
