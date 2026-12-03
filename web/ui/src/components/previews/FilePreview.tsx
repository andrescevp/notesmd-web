import type { TreeEntry } from "../../api/types";
import { type FileKind, fileKindFromPath, MAX_CONVERT_BYTES } from "../../lib/file-kind";
import { formatBytes } from "../../lib/format";
import type { MetaStatus } from "../../lib/use-file-meta";
import { LoadingState } from "../StateMessage";
import { CodePreview } from "./CodePreview";
import { DocumentPreview } from "./DocumentPreview";
import { DownloadOnly } from "./DownloadOnly";
import { HtmlPreview } from "./HtmlPreview";
import { SpreadsheetPreview } from "./SpreadsheetPreview";

/** Kinds that fetch and parse the whole file in the browser. */
const CONVERTIBLE_KINDS: ReadonlySet<FileKind> = new Set([
  "document",
  "spreadsheet",
  "csv",
  "code",
]);

export interface FilePreviewProps {
  vault: string;
  entry: TreeEntry;
  url: string;
  size?: number;
  metaStatus: MetaStatus;
  onRetryMeta: () => void;
}

export function FilePreview({
  vault,
  entry,
  url,
  size,
  metaStatus,
  onRetryMeta,
}: FilePreviewProps) {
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
      return <HtmlPreview vault={vault} path={entry.path} name={entry.name} url={url} />;
    case "document":
      return <DocumentPreview vault={vault} path={entry.path} />;
    case "spreadsheet":
    case "csv":
      return <SpreadsheetPreview vault={vault} path={entry.path} />;
    case "code":
      return <CodePreview vault={vault} path={entry.path} name={entry.name} url={url} />;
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
    default:
      return (
        <DownloadOnly url={url} name={entry.name} reason="This file type has no inline preview." />
      );
  }
}
