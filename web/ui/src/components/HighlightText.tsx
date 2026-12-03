import { Fragment } from "react";

import { splitHighlight } from "../lib/highlight";

export interface HighlightTextProps {
  text: string;
  query: string;
}

/** Highlights every case-insensitive query match without raw HTML. */
export function HighlightText({ text, query }: HighlightTextProps) {
  const segments = splitHighlight(text, query);

  return (
    <>
      {segments.map((segment) =>
        segment.match ? (
          <mark
            key={segment.start}
            className="rounded-sm bg-warning px-0.5 text-warning-foreground"
          >
            {segment.text}
          </mark>
        ) : (
          <Fragment key={segment.start}>{segment.text}</Fragment>
        ),
      )}
    </>
  );
}
