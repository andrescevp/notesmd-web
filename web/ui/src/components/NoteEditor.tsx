import MDEditor from "@uiw/react-md-editor";
import "@uiw/react-md-editor/markdown-editor.css";
import { useState } from "react";
import { ApiError } from "../api/client";
import { useUpdateNote } from "../api/hooks";
import { errorMessage, formatBytes } from "../lib/format";
import { useIsDarkMode } from "../lib/theme";
import { Button } from "./ui";

/**
 * PUT /note accepts 2 MiB of raw content and writes it directly (no CLI
 * normalizer), so the editor sends the full body including frontmatter.
 * Create-note keeps its smaller 96 KiB argv cap.
 */
export const NOTE_EDIT_LIMIT_BYTES = 2 * 1024 * 1024;

export interface NoteEditorProps {
  vault: string;
  path: string;
  initialContent: string;
  onCancel: () => void;
  onSaved: (path: string) => void;
}

function contentBytes(value: string): number {
  return new TextEncoder().encode(value).length;
}

function saveErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 413 || error.code === "too_large") {
      return "The note content is too large. Keep it under 2 MiB (2,097,152 bytes).";
    }
    if (error.status === 403) {
      return "Writes are disabled on this server. Restart it with --allow-write.";
    }
    return error.message;
  }
  return errorMessage(error);
}

export function NoteEditor({ vault, path, initialContent, onCancel, onSaved }: NoteEditorProps) {
  const update = useUpdateNote(vault);
  const isDark = useIsDarkMode();
  const [draft, setDraft] = useState(initialContent);
  const [error, setError] = useState<string | null>(null);
  const bytes = contentBytes(draft);

  const save = () => {
    setError(null);
    if (bytes > NOTE_EDIT_LIMIT_BYTES) {
      setError(`Content is ${formatBytes(bytes)}. The limit is 2 MiB (2,097,152 bytes).`);
      return;
    }
    update.mutate(
      { path, content: draft },
      {
        onSuccess: () => onSaved(path),
        onError: (cause) => setError(saveErrorMessage(cause)),
      },
    );
  };

  return (
    <div data-testid="note-editor" className="space-y-3">
      <div data-color-mode={isDark ? "dark" : "light"}>
        <MDEditor
          value={draft}
          onChange={(value) => setDraft(value ?? "")}
          preview="live"
          previewOptions={{ skipHtml: true }}
          height={520}
          visibleDragbar={false}
          textareaProps={{ "aria-label": "Note content", spellCheck: false }}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[11px] text-muted-foreground">
          {formatBytes(bytes)} / 2 MiB
        </span>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={onCancel} disabled={update.isPending}>
            Cancel
          </Button>
          <Button variant="primary" onClick={save} disabled={update.isPending}>
            {update.isPending ? "Saving…" : "Save"}
          </Button>
        </div>
      </div>
      {error ? (
        <p role="alert" className="text-sm leading-5 text-foreground">
          {error}
        </p>
      ) : null}
    </div>
  );
}
