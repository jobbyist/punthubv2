import { Fragment } from "react";

import { splitForm } from "@/lib/punt-ai-extras";
import { answerHeadline, formatAnswer } from "@/lib/punt-ai-format";

/** A PUNT AI message with real bold and italics. `limit` reveals it progressively. */
export function PuntAiText({ text, limit }: { text: string; limit: number }) {
  const { headline, body } = answerHeadline(text);
  let left = headline ? limit - headline.length : limit;
  return (
    <div className="space-y-1">
      {headline && (
        <h3 className="pb-2 font-display text-2xl font-extrabold leading-[1.12]">
          {headline.slice(0, Math.max(0, limit))}
        </h3>
      )}
      {formatAnswer(body).map((line, i) => {
        if (left <= 0) return null;
        if (!line.length) return <div key={i} className="h-2" />;
        return (
          <p key={i} className="break-words">
            {line.map((segment, j) => {
              const part = segment.text.slice(0, Math.max(0, left));
              left -= part.length;
              const chips = splitForm(part).map((piece, k) =>
                piece.form ? (
                  <span key={k} className="inline-flex gap-1 align-middle" aria-label={piece.text}>
                    {piece.form.map((result, n) => (
                      <span
                        key={n}
                        aria-hidden="true"
                        className={`grid size-5 place-items-center rounded-md text-[11px] font-bold ${
                          result === "W"
                            ? "bg-primary text-primary-foreground"
                            : result === "D"
                              ? "bg-muted-foreground/25 text-foreground"
                              : "bg-foreground text-background"
                        }`}
                      >
                        {result}
                      </span>
                    ))}
                  </span>
                ) : (
                  <Fragment key={k}>{piece.text}</Fragment>
                ),
              );
              const inner = segment.italic ? <em>{chips}</em> : chips;
              return segment.bold ? (
                <strong key={j} className="font-bold">
                  {inner}
                </strong>
              ) : (
                <Fragment key={j}>{inner}</Fragment>
              );
            })}
          </p>
        );
      })}
    </div>
  );
}
