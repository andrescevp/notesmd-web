import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useNote } from "../api/hooks";
import { formatBytes, formatDate } from "../lib/format";
import { LoadingState, StateMessage } from "./StateMessage";

export interface NoteViewProps {
  vault: string;
  path: string;
}

export function NoteView({ vault, path }: NoteViewProps) {
  const note = useNote(vault, path);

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
  const meta = [formatBytes(size), modified ? `Modified ${formatDate(modified)}` : ""].filter(
    Boolean,
  );

  return (
    <article className="mx-auto w-full max-w-3xl px-4 py-6 md:px-8" data-testid="note-view">
      <header className="mb-6 border-b border-border pb-4">
        <h2 className="text-2xl font-semibold tracking-tight text-foreground">{name}</h2>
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
      {content.trim().length === 0 ? (
        <p className="text-sm text-muted-foreground">This note is empty.</p>
      ) : (
        <div className="markdown-body">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
        </div>
      )}
    </article>
  );
}
