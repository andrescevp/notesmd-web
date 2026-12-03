import { useEffect, useId, useRef, useState } from "react";

import { errorMessage } from "../lib/format";
import { useIsDarkMode } from "../lib/theme";

interface MermaidApi {
  initialize: (config: Record<string, unknown>) => void;
  render: (id: string, code: string) => Promise<{ svg: string }>;
}

/**
 * Mermaid draws into a temporary `#d<id>` container (or `#i<id>` when
 * sandboxed) before serialising the SVG and normally removes it itself. Its
 * cleanup runs only when `suppressErrorRendering` is enabled, so remove the
 * containers defensively: a failed diagram must never leave a second, visible
 * error graphic in <body>.
 */
function removeTempContainers(renderId: string): void {
  if (typeof document === "undefined") {
    return;
  }
  for (const prefix of ["d", "i"]) {
    document.getElementById(`${prefix}${renderId}`)?.remove();
  }
}

/**
 * Renders a fenced ```mermaid block with a lazily imported Mermaid build.
 * `securityLevel: "strict"` makes Mermaid sanitise labels with DOMPurify
 * before the generated SVG is inserted here; `suppressErrorRendering` keeps
 * Mermaid from painting its own error diagram instead of our fallback.
 */
export function MermaidDiagram({ code }: { code: string }) {
  const isDark = useIsDarkMode();
  const reactId = useId();
  const baseId = `mermaid-${reactId.replace(/[^A-Za-z0-9_-]/g, "")}`;
  const sequence = useRef(0);
  const container = useRef<HTMLDivElement>(null);
  const [svg, setSvg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Mermaid returns an SVG string; strict mode sanitises labels before we mount it.
  useEffect(() => {
    if (container.current) {
      container.current.innerHTML = svg ?? "";
    }
  }, [svg]);

  useEffect(() => {
    let cancelled = false;
    sequence.current += 1;
    const renderId = `${baseId}-${sequence.current}`;
    setSvg(null);
    setError(null);

    void (async () => {
      try {
        const module = await import("mermaid");
        const mermaid = (module.default ?? module) as MermaidApi;
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: "strict",
          suppressErrorRendering: true,
          theme: isDark ? "dark" : "default",
        });
        const result = await mermaid.render(renderId, code);
        if (!cancelled) {
          setSvg(result.svg);
        }
      } catch (cause) {
        if (!cancelled) {
          setError(errorMessage(cause));
        }
      } finally {
        removeTempContainers(renderId);
      }
    })();

    return () => {
      cancelled = true;
      removeTempContainers(renderId);
    };
  }, [baseId, code, isDark]);

  return (
    <figure
      data-testid="mermaid"
      className="my-5 overflow-x-auto rounded-lg border border-border bg-card p-3"
    >
      <figcaption className="sr-only">Mermaid diagram</figcaption>
      {svg ? (
        <div ref={container} className="flex justify-center [&_svg]:max-w-full" />
      ) : error ? (
        <div className="space-y-2">
          <pre>
            <code>{code}</code>
          </pre>
          <p role="alert" className="text-xs text-destructive">
            Diagram error: {error}
          </p>
        </div>
      ) : (
        <p role="status" className="text-xs text-muted-foreground">
          Rendering diagram…
        </p>
      )}
    </figure>
  );
}
