import { useEffect, useState } from "react";
import { fetchFileBytes } from "../../api/client";
import { errorMessage } from "../../lib/format";
import { LoadingState, StateMessage } from "../StateMessage";

interface DocumentState {
  status: "loading" | "ready" | "error";
  html: string;
  message?: string;
}

export interface DocumentPreviewProps {
  vault: string;
  path: string;
}

/**
 * DOCX conversion stays lazy: mammoth and DOMPurify are imported only when a
 * document preview mounts. The generated HTML is sanitized before it reaches
 * the DOM. The parent keys the component by path so a previous document is
 * never painted under a new header.
 */
export function DocumentPreview({ vault, path }: DocumentPreviewProps) {
  const [state, setState] = useState<DocumentState>({ status: "loading", html: "" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    // `attempt` is a retry nonce: reading it only restarts the effect.
    void attempt;
    let active = true;
    setState({ status: "loading", html: "" });

    const load = async () => {
      try {
        const [{ default: mammoth }, { default: DOMPurify }] = await Promise.all([
          import("mammoth"),
          import("dompurify"),
        ]);
        const buffer = await fetchFileBytes(vault, path);
        const result = await mammoth.convertToHtml({ arrayBuffer: buffer });
        const html = DOMPurify.sanitize(result.value, { USE_PROFILES: { html: true } });
        if (active) {
          setState({ status: "ready", html });
        }
      } catch (cause) {
        if (active) {
          setState({ status: "error", html: "", message: errorMessage(cause) });
        }
      }
    };
    void load();

    return () => {
      active = false;
    };
  }, [vault, path, attempt]);

  return (
    <div data-testid="document-preview">
      {state.status === "loading" ? (
        <LoadingState label="Converting document" />
      ) : state.status === "error" ? (
        <StateMessage
          title="Could not preview this document"
          description={state.message}
          onRetry={() => setAttempt((value) => value + 1)}
        />
      ) : (
        <div className="markdown-body max-h-[75vh] overflow-auto rounded-md border border-border p-4">
          <div
            // biome-ignore lint/security/noDangerouslySetInnerHtml: mammoth output is sanitized with DOMPurify before rendering.
            dangerouslySetInnerHTML={{ __html: state.html }}
          />
        </div>
      )}
    </div>
  );
}
