import { ApiError } from "../api/client";
import { cn } from "../lib/cn";
import { errorMessage } from "../lib/format";
import { AlertTriangleIcon } from "./Icons";
import { Button } from "./ui";

export interface StateMessageProps {
  title: string;
  description?: string;
  error?: unknown;
  onRetry?: () => void;
  compact?: boolean;
}

export function StateMessage({
  title,
  description,
  error,
  onRetry,
  compact = false,
}: StateMessageProps) {
  const message = error ? errorMessage(error) : undefined;
  const code = error instanceof ApiError ? error.code : undefined;
  return (
    <div
      role={error ? "alert" : "status"}
      className={cn(
        "mx-auto flex w-full max-w-md flex-col items-center gap-2 rounded-lg border border-dashed border-border text-center",
        compact ? "p-4" : "p-8",
      )}
    >
      {error ? <AlertTriangleIcon className="size-5 text-destructive" /> : null}
      <p className="text-sm font-medium text-foreground">{title}</p>
      {description ? (
        <p className="text-xs leading-5 text-muted-foreground">{description}</p>
      ) : null}
      {message ? <p className="text-sm leading-5 text-foreground">{message}</p> : null}
      {code ? (
        <p className="font-mono text-[11px] uppercase tracking-wide text-muted-foreground">
          {code}
        </p>
      ) : null}
      {onRetry ? (
        <Button variant="secondary" size="sm" onClick={onRetry} className="mt-1">
          Retry
        </Button>
      ) : null}
    </div>
  );
}

export function LoadingState({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="mx-auto flex w-full max-w-xl flex-col gap-3"
    >
      <span className="sr-only">{label}</span>
      <span className="h-4 w-1/3 animate-pulse rounded-sm bg-muted" />
      <span className="h-3 w-full animate-pulse rounded-sm bg-muted" />
      <span className="h-3 w-11/12 animate-pulse rounded-sm bg-muted" />
      <span className="h-3 w-4/5 animate-pulse rounded-sm bg-muted" />
      <span className="h-3 w-2/3 animate-pulse rounded-sm bg-muted" />
    </div>
  );
}
