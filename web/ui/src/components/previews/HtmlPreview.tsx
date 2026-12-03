import { useId, useState } from "react";
import { cn } from "../../lib/cn";
import { CodePreview } from "./CodePreview";

type HtmlTab = "preview" | "source";

const TABS: ReadonlyArray<{ value: HtmlTab; label: string }> = [
  { value: "preview", label: "Preview" },
  { value: "source", label: "Source" },
];

export interface HtmlPreviewProps {
  vault: string;
  path: string;
  name: string;
  url: string;
}

/**
 * HTML files render in a fully sandboxed frame (no scripts, no same-origin)
 * and can be inspected as highlighted markup without leaving the viewer.
 */
export function HtmlPreview({ vault, path, name, url }: HtmlPreviewProps) {
  const [tab, setTab] = useState<HtmlTab>("preview");
  const id = useId();

  return (
    <div data-testid="html-preview" className="space-y-3">
      <div
        role="tablist"
        aria-label="HTML preview mode"
        className="inline-flex rounded-md border border-border bg-muted p-0.5"
      >
        {TABS.map((entry) => {
          const selected = tab === entry.value;
          return (
            <button
              key={entry.value}
              type="button"
              role="tab"
              id={`${id}-${entry.value}-tab`}
              aria-selected={selected}
              aria-controls={`${id}-${entry.value}-panel`}
              onClick={() => setTab(entry.value)}
              className={cn(
                "h-7 rounded-sm px-3 text-xs font-medium transition-colors",
                selected
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {entry.label}
            </button>
          );
        })}
      </div>
      {tab === "preview" ? (
        <div role="tabpanel" id={`${id}-preview-panel`} aria-labelledby={`${id}-preview-tab`}>
          <iframe
            title={name}
            src={url}
            sandbox=""
            className="h-[75vh] w-full rounded-md border border-border bg-background"
          />
        </div>
      ) : (
        <div role="tabpanel" id={`${id}-source-panel`} aria-labelledby={`${id}-source-tab`}>
          <CodePreview
            vault={vault}
            path={path}
            name={name}
            url={url}
            language="xml"
            label="HTML"
          />
        </div>
      )}
    </div>
  );
}
