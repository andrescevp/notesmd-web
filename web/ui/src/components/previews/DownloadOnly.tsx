import { DownloadIcon } from "../Icons";
import { Button } from "../ui";

export const LINK_CLASS =
  "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted";

export interface DownloadOnlyProps {
  url: string;
  name: string;
  reason: string;
  onRetry?: () => void;
}

export function DownloadOnly({ url, name, reason, onRetry }: DownloadOnlyProps) {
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
