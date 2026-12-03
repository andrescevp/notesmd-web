import { useEffect, useState } from "react";
import { useFileText } from "../../api/hooks";
import { highlightCode } from "../../lib/code-highlight";
import { languageFromPath, languageLabel } from "../../lib/code-language";
import { fileExtension } from "../../lib/paths";
import { LoadingState, StateMessage } from "../StateMessage";

/** Rendering more than this many characters in one <pre> is not useful. */
export const MAX_CODE_CHARS = 200_000;

type HighlightStatus = "loading" | "ready" | "plain";

interface HighlightState {
  status: HighlightStatus;
  html?: string;
}

function prettyJson(text: string): string {
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text;
  }
}

export function prepareCodeText(raw: string, path: string): { text: string; truncated: boolean } {
  if (raw.length > MAX_CODE_CHARS) {
    return { text: raw.slice(0, MAX_CODE_CHARS), truncated: true };
  }
  const formatted = fileExtension(path) === "json" ? prettyJson(raw) : raw;
  if (formatted.length > MAX_CODE_CHARS) {
    // Pretty-printing can expand the source past the display cap.
    return { text: formatted.slice(0, MAX_CODE_CHARS), truncated: true };
  }
  return { text: formatted, truncated: false };
}

export interface CodePreviewProps {
  vault: string;
  path: string;
  name: string;
  url: string;
  /** Overrides the language derived from the path (HTML source uses xml). */
  language?: string;
  /** Overrides the visible badge, e.g. "HTML" while highlighting as xml. */
  label?: string;
}

/**
 * Fetches a text file through the existing 50 MiB guard and highlights it with
 * a lazily loaded highlight.js grammar. The source stays readable while the
 * grammar loads, and falls back to plain text if highlighting fails.
 */
export function CodePreview({ vault, path, name, url, language, label }: CodePreviewProps) {
  const file = useFileText(vault, path);
  const resolvedLanguage = language ?? languageFromPath(path);
  const { text, truncated } = prepareCodeText(file.data ?? "", path);
  const [highlight, setHighlight] = useState<HighlightState>({ status: "loading" });

  useEffect(() => {
    if (file.isPending || file.isError || resolvedLanguage === "plaintext") {
      return;
    }
    let active = true;
    setHighlight({ status: "loading" });
    highlightCode(text, resolvedLanguage).then(
      (html) => {
        if (active) {
          setHighlight(html ? { status: "ready", html } : { status: "plain" });
        }
      },
      () => {
        if (active) {
          setHighlight({ status: "plain" });
        }
      },
    );
    return () => {
      active = false;
    };
  }, [file.isPending, file.isError, text, resolvedLanguage]);

  if (file.isPending) {
    return <LoadingState label="Loading file" />;
  }

  if (file.isError) {
    return (
      <StateMessage
        title="Could not preview this file"
        error={file.error}
        onRetry={() => void file.refetch()}
      />
    );
  }

  const status = resolvedLanguage === "plaintext" ? "plain" : highlight.status;
  const html = status === "ready" ? highlight.html : undefined;

  return (
    <div data-testid="code-preview" className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          data-testid="code-language"
          className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground"
        >
          {label ?? languageLabel(resolvedLanguage)}
        </span>
        {status === "loading" ? (
          <span role="status" aria-live="polite" className="text-[11px] text-muted-foreground">
            Highlighting code
          </span>
        ) : null}
      </div>
      <pre
        data-testid="text-preview"
        className="max-h-[70vh] overflow-auto rounded-md border border-border bg-muted p-4 font-mono text-xs leading-5 text-foreground"
      >
        {html ? (
          // biome-ignore lint/security/noDangerouslySetInnerHtml: highlight.js escapes the source before emitting token spans.
          <code className="hljs" dangerouslySetInnerHTML={{ __html: html }} />
        ) : (
          <code className="hljs">{text}</code>
        )}
      </pre>
      {truncated ? (
        <p className="text-[11px] leading-4 text-muted-foreground">
          Showing the first {MAX_CODE_CHARS.toLocaleString("en-US")} characters.{" "}
          <a
            href={url}
            download={name}
            className="underline underline-offset-2 hover:text-foreground"
          >
            Download
          </a>{" "}
          the file to see everything.
        </p>
      ) : null}
    </div>
  );
}
