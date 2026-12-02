import type { ReactNode } from "react";

import { Badge } from "./ui";

export interface FrontmatterPanelProps {
  data: Record<string, unknown>;
}

function isScalar(value: unknown): value is string | number | boolean {
  return typeof value === "string" || typeof value === "number" || typeof value === "boolean";
}

function Value({ value }: { value: unknown }): ReactNode {
  if (value === null || value === undefined || value === "") {
    return <span className="text-muted-foreground">—</span>;
  }

  if (Array.isArray(value)) {
    if (value.length === 0) {
      return <span className="text-muted-foreground">—</span>;
    }
    if (value.every(isScalar)) {
      return (
        <span className="flex flex-wrap gap-1.5">
          {value.map((item) => (
            <Badge key={String(item)}>{String(item)}</Badge>
          ))}
        </span>
      );
    }
    return <StructuredValue value={value} />;
  }

  if (typeof value === "object") {
    return <StructuredValue value={value} />;
  }

  return <span className="break-words text-sm text-foreground">{String(value)}</span>;
}

function StructuredValue({ value }: { value: unknown }) {
  return (
    <pre className="max-h-48 overflow-auto rounded-md bg-muted px-3 py-2 font-mono text-xs leading-5 text-foreground">
      {JSON.stringify(value, null, 2)}
    </pre>
  );
}

export function FrontmatterPanel({ data }: FrontmatterPanelProps) {
  const entries = Object.entries(data);
  if (entries.length === 0) {
    return null;
  }

  return (
    <section
      data-testid="frontmatter"
      aria-labelledby="frontmatter-heading"
      className="mb-6 rounded-lg border border-border bg-muted/30 p-4"
    >
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h3
          id="frontmatter-heading"
          className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
        >
          Properties
        </h3>
        <span className="text-[11px] text-muted-foreground">{entries.length}</span>
      </div>
      <dl className="grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-[minmax(8rem,auto)_1fr]">
        {entries.map(([key, value]) => (
          <div key={key} className="contents">
            <dt className="text-xs font-medium text-muted-foreground sm:pt-0.5">{key}</dt>
            <dd className="min-w-0 text-sm text-foreground">
              <Value value={value} />
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
