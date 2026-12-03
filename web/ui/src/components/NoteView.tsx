import { lazy, Suspense, useState } from "react";
import { useNote } from "../api/hooks";
import { formatBytes, formatDate } from "../lib/format";
import { splitFrontmatter } from "../lib/frontmatter";
import { FrontmatterPanel } from "./FrontmatterPanel";
import { MarkdownView } from "./MarkdownView";
import { LoadingState, StateMessage } from "./StateMessage";
import { Button } from "./ui";

/** The editor and its CSS stay out of the initial bundle. */
const NoteEditor = lazy(() =>
  import("./NoteEditor").then((module) => ({ default: module.NoteEditor })),
);

export interface NoteViewProps {
  vault: string;
  path: string;
  writeEnabled: boolean;
  onOpenNote: (path: string) => void;
  onOpenFile: (path: string) => void;
  onSaved: (path: string) => void;
}

export function NoteView({
  vault,
  path,
  writeEnabled,
  onOpenNote,
  onOpenFile,
  onSaved,
}: NoteViewProps) {
  const note = useNote(vault, path);
  const [editing, setEditing] = useState(false);

  if (note.isPending) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-6 md:px-8">
        <LoadingState label="Opening note" />
      </div>
    );
  }

  if (note.isError) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-6 md:px-8">
        <StateMessage
          title="Could not open this note"
          error={note.error}
          onRetry={() => void note.refetch()}
        />
      </div>
    );
  }

  const { name, path: notePath, content, size, modified } = note.data;
  const frontmatter = splitFrontmatter(content);
  const hasFrontmatter = frontmatter.data !== null && Object.keys(frontmatter.data).length > 0;
  const meta = [formatBytes(size), modified ? `Modified ${formatDate(modified)}` : ""].filter(
    Boolean,
  );
  const canEdit = writeEnabled && /\.md$/i.test(notePath);

  return (
    <article className="mx-auto w-full max-w-3xl px-4 py-6 md:px-8" data-testid="note-view">
      <header className="mb-6 border-b border-border pb-4">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-2xl font-semibold tracking-tight text-foreground">{name}</h2>
          {canEdit ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setEditing(true)}
              aria-label="Edit note"
              disabled={editing}
            >
              Edit
            </Button>
          ) : null}
        </div>
        <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          <span className="font-mono">{notePath}</span>
          {meta.map((item) => (
            <span key={item} className="flex items-center gap-2">
              <span aria-hidden="true">·</span>
              <span>{item}</span>
            </span>
          ))}
        </p>
      </header>
      {editing ? (
        <Suspense fallback={<LoadingState label="Loading editor" />}>
          <NoteEditor
            vault={vault}
            path={notePath}
            initialContent={content}
            onCancel={() => setEditing(false)}
            onSaved={(savedPath) => {
              setEditing(false);
              onSaved(savedPath);
            }}
          />
        </Suspense>
      ) : (
        <>
          {frontmatter.error ? (
            <p
              role="alert"
              className="mb-4 rounded-md border border-border bg-muted px-3 py-2 text-sm leading-5 text-muted-foreground"
            >
              Frontmatter could not be parsed: {frontmatter.error}
            </p>
          ) : null}
          {hasFrontmatter ? <FrontmatterPanel data={frontmatter.data ?? {}} /> : null}
          {frontmatter.body.trim().length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {hasFrontmatter ? "This note has no body." : "This note is empty."}
            </p>
          ) : (
            <MarkdownView
              vault={vault}
              notePath={notePath}
              content={frontmatter.body}
              onOpenNote={onOpenNote}
              onOpenFile={onOpenFile}
            />
          )}
        </>
      )}
    </article>
  );
}
