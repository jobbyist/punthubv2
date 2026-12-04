import { Fragment } from "react";

import { formatAnswer } from "@/lib/punt-ai-format";

/** A PUNT AI message with real bold and italics. `limit` reveals it progressively. */
export function PuntAiText({ text, limit }: { text: string; limit: number }) {
  let left = limit;
  return (
    <div className="space-y-1">
      {formatAnswer(text).map((line, i) => {
        if (left <= 0) return null;
        if (!line.length) return <div key={i} className="h-2" />;
        return (
          <p key={i} className="break-words">
            {line.map((segment, j) => {
              const part = segment.text.slice(0, Math.max(0, left));
              left -= part.length;
              const inner = segment.italic ? <em>{part}</em> : part;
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
