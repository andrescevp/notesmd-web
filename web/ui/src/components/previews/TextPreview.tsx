import { useFileText } from "../../api/hooks";
import { fileExtension } from "../../lib/paths";
import { LoadingState, StateMessage } from "../StateMessage";

/** Rendering more than this many characters in one <pre> is not useful. */
const MAX_TEXT_CHARS = 200_000;

function prettyJson(text: string): string {
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text;
  }
}

export interface TextPreviewProps {
  vault: string;
  path: string;
}

export function TextPreview({ vault, path }: TextPreviewProps) {
  const file = useFileText(vault, path);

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

  const raw = file.data;
  const truncated = raw.length > MAX_TEXT_CHARS;
  const formatted = !truncated && fileExtension(path) === "json" ? prettyJson(raw) : raw;
  const text = truncated ? raw.slice(0, MAX_TEXT_CHARS) : formatted;

  return (
    <div className="space-y-2">
      <pre
        data-testid="text-preview"
        className="max-h-[70vh] overflow-auto rounded-md border border-border bg-muted p-4 font-mono text-xs leading-5 text-foreground"
      >
        {text}
      </pre>
      {truncated ? (
        <p className="text-[11px] leading-4 text-muted-foreground">
          Showing the first {MAX_TEXT_CHARS.toLocaleString()} characters. Download the file to see
          everything.
        </p>
      ) : null}
    </div>
  );
}
