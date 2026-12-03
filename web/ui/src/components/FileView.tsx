import { useEffect, useState } from "react";
import { fetchFileMeta, fileUrl } from "../api/client";
import type { TreeEntry } from "../api/types";
import { type FileKind, fileKindFromPath, MAX_CONVERT_BYTES } from "../lib/file-kind";
import { formatBytes, formatDate } from "../lib/format";
import { DownloadIcon } from "./Icons";
import { CsvPreview } from "./previews/CsvPreview";
import { DocumentPreview } from "./previews/DocumentPreview";
import { SpreadsheetPreview } from "./previews/SpreadsheetPreview";
import { TextPreview } from "./previews/TextPreview";
import { LoadingState } from "./StateMessage";
import { Button } from "./ui";

export interface FileViewProps {
  vault: string;
  entry: TreeEntry;
}

const LINK_CLASS =
  "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted";

/** Kinds that fetch and parse the whole file in the browser. */
const CONVERTIBLE_KINDS: ReadonlySet<FileKind> = new Set([
  "document",
  "spreadsheet",
  "csv",
  "text",
]);

type MetaStatus = "loading" | "ready" | "error";

interface FileMetaState {
  path: string;
  size?: number;
  modified?: string;
  status: MetaStatus;
}

function initialMeta(entry: TreeEntry): FileMetaState {
  return {
    path: entry.path,
    size: entry.size,
    modified: entry.modified,
    status: typeof entry.size === "number" ? "ready" : "loading",
  };
}

/**
 * Tree entries carry size/modified; files opened from markdown links do not.
 * For those, HEAD the raw endpoint once so the header is complete and the
 * conversion guard cannot be bypassed. State for another path is ignored until
 * the effect catches up, so a previous file's size never applies to this one.
 */
function useFileMeta(vault: string, entry: TreeEntry) {
  const [state, setState] = useState<FileMetaState>(() => initialMeta(entry));
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    // `attempt` is a retry nonce: reading it only restarts the effect.
    void attempt;
    if (typeof entry.size === "number") {
      setState({ path: entry.path, size: entry.size, modified: entry.modified, status: "ready" });
      return;
    }
    let active = true;
    setState({ path: entry.path, modified: entry.modified, status: "loading" });
    fetchFileMeta(vault, entry.path).then(
      (meta) => {
        if (active) {
          setState({ path: entry.path, ...meta, status: "ready" });
        }
      },
      () => {
        if (active) {
          setState({ path: entry.path, modified: entry.modified, status: "error" });
        }
      },
    );
    return () => {
      active = false;
    };
  }, [vault, entry.path, entry.size, entry.modified, attempt]);

  const current = state.path === entry.path ? state : initialMeta(entry);
  return { ...current, retry: () => setAttempt((value) => value + 1) };
}

function DownloadOnly({
  url,
  name,
  reason,
  onRetry,
}: {
  url: string;
  name: string;
  reason: string;
  onRetry?: () => void;
}) {
  return (
    <div className="rounded-lg border border-dashed border-border p-8 text-center">
      <p className="text-sm font-medium text-foreground">No inline preview for this file</p>
      <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-muted-foreground">{reason}</p>
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        <a href={url} target="_blank" rel="noreferrer noopener" className={LINK_CLASS}>
          Open file
        </a>
        <a href={url} download={name} className={LINK_CLASS}>
          <DownloadIcon className="size-3.5" />
          Download
        </a>
        {onRetry ? (
          <Button variant="secondary" size="sm" onClick={onRetry}>
            Retry
          </Button>
        ) : null}
      </div>
    </div>
  );
}

interface FilePreviewProps {
  vault: string;
  entry: TreeEntry;
  url: string;
  size?: number;
  metaStatus: MetaStatus;
  onRetryMeta: () => void;
}

function FilePreview({ vault, entry, url, size, metaStatus, onRetryMeta }: FilePreviewProps) {
  const kind = fileKindFromPath(entry.path);
  const tooLarge = typeof size === "number" && size > MAX_CONVERT_BYTES;
  const largeReason = `This file is ${formatBytes(size)}. Inline previews are limited to 50 MiB.`;

  if (CONVERTIBLE_KINDS.has(kind)) {
    if (tooLarge) {
      return <DownloadOnly url={url} name={entry.name} reason={largeReason} />;
    }
    if (metaStatus === "error") {
      // Streamed media stay usable; only whole-file converters need a size.
      return (
        <DownloadOnly
          url={url}
          name={entry.name}
          reason="The file details could not be checked, so the preview was skipped. Download the file instead."
          onRetry={onRetryMeta}
        />
      );
    }
    if (metaStatus === "loading") {
      return <LoadingState label="Checking file" />;
    }
  }

  switch (kind) {
    case "image":
      return (
        <img
          src={url}
          alt={entry.name}
          className="max-h-[75vh] max-w-full rounded-md border border-border object-contain"
        />
      );
    case "video":
      return (
        // biome-ignore lint/a11y/useMediaCaption: vault video files have no caption track.
        <video
          src={url}
          controls
          preload="metadata"
          aria-label={entry.name}
          className="max-h-[75vh] w-full rounded-md border border-border"
        />
      );
    case "audio":
      return (
        // biome-ignore lint/a11y/useMediaCaption: vault audio files have no caption track.
        <audio src={url} controls preload="metadata" aria-label={entry.name} className="w-full" />
      );
    case "pdf":
      return (
        <iframe
          title={entry.name}
          src={url}
          className="h-[75vh] w-full rounded-md border border-border bg-background"
        />
      );
    case "html":
      return (
        <iframe
          title={entry.name}
          src={url}
          sandbox=""
          className="h-[75vh] w-full rounded-md border border-border bg-background"
        />
      );
    case "document":
      return <DocumentPreview vault={vault} path={entry.path} />;
    case "spreadsheet":
      return <SpreadsheetPreview vault={vault} path={entry.path} />;
    case "csv":
      return <CsvPreview vault={vault} path={entry.path} />;
    case "document-legacy":
      return (
        <DownloadOnly
          url={url}
          name={entry.name}
          reason="Legacy Word documents (.doc) cannot be previewed. Download the file instead."
        />
      );
    case "spreadsheet-legacy":
      return (
        <DownloadOnly
          url={url}
          name={entry.name}
          reason="Legacy Excel workbooks (.xls) cannot be previewed. Download the file instead."
        />
      );
    case "text":
      return <TextPreview vault={vault} path={entry.path} />;
    default:
      return (
        <DownloadOnly url={url} name={entry.name} reason="This file type has no inline preview." />
      );
  }
}

export function FileView({ vault, entry }: FileViewProps) {
  const url = fileUrl(vault, entry.path);
  const { size, modified, status, retry } = useFileMeta(vault, entry);
  const meta = [
    typeof size === "number" ? formatBytes(size) : "Size —",
    modified ? `Modified ${formatDate(modified)}` : "",
  ].filter(Boolean);

  return (
    <section
      data-testid="file-view"
      className="mx-auto flex h-full w-full max-w-5xl flex-col gap-4 px-4 py-6 md:px-8"
    >
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
        <div className="min-w-0">
          <h2 className="truncate text-2xl font-semibold tracking-tight text-foreground">
            {entry.name}
          </h2>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
            <span className="font-mono">{entry.path}</span>
            {meta.map((item) => (
              <span key={item} className="flex items-center gap-2">
                <span aria-hidden="true">·</span>
                <span>{item}</span>
              </span>
            ))}
          </p>
        </div>
        <a data-testid="file-download" href={url} download={entry.name} className={LINK_CLASS}>
          <DownloadIcon className="size-3.5" />
          Download
        </a>
      </header>
      <div data-testid="file-preview" className="min-h-0 flex-1">
        <FilePreview
          key={`${vault}:${entry.path}`}
          vault={vault}
          entry={entry}
          url={url}
          size={size}
          metaStatus={status}
          onRetryMeta={retry}
        />
      </div>
    </section>
  );
}
