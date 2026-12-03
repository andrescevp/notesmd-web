import { useState } from "react";
import { fileUrl } from "../api/client";
import type { TreeEntry } from "../api/types";
import { cn } from "../lib/cn";
import {
  FILE_WIDTHS,
  type FileWidth,
  fileWidthClass,
  readFileWidth,
  writeFileWidth,
} from "../lib/file-width";
import { formatBytes, formatDate } from "../lib/format";
import { useFileMeta } from "../lib/use-file-meta";
import { DownloadIcon } from "./Icons";
import { LINK_CLASS } from "./previews/DownloadOnly";
import { FilePreview } from "./previews/FilePreview";

const WIDTH_LABELS: Readonly<Record<FileWidth, string>> = {
  narrow: "Narrow",
  wide: "Wide",
  full: "Full",
};

export interface FileViewProps {
  vault: string;
  entry: TreeEntry;
}

export function FileView({ vault, entry }: FileViewProps) {
  const url = fileUrl(vault, entry.path);
  const { size, modified, status, retry } = useFileMeta(vault, entry);
  const [width, setWidth] = useState<FileWidth>(() => readFileWidth());
  const meta = [
    typeof size === "number" ? formatBytes(size) : "Size —",
    modified ? `Modified ${formatDate(modified)}` : "",
  ].filter(Boolean);

  const changeWidth = (next: FileWidth) => {
    setWidth(next);
    writeFileWidth(next);
  };

  return (
    <section
      data-testid="file-view"
      className={cn(
        "mx-auto flex h-full w-full flex-col gap-4 px-4 py-6 md:px-8",
        fileWidthClass(width),
      )}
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
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>Width</span>
            <select
              data-testid="file-width"
              aria-label="Preview width"
              value={width}
              onChange={(event) => changeWidth(event.target.value as FileWidth)}
              className="h-8 rounded-md border border-input bg-background px-2 text-xs text-foreground"
            >
              {FILE_WIDTHS.map((option) => (
                <option key={option} value={option}>
                  {WIDTH_LABELS[option]}
                </option>
              ))}
            </select>
          </label>
          <a data-testid="file-download" href={url} download={entry.name} className={LINK_CLASS}>
            <DownloadIcon className="size-3.5" />
            Download
          </a>
        </div>
      </header>
      <div data-testid="file-preview" data-preview-width={width} className="min-h-0 flex-1">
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
