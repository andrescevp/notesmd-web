import { LoadingState, StateMessage } from "./StateMessage";

export type EmptyMainStatus = "loading" | "error" | "no-vaults" | "idle";

export interface EmptyMainProps {
  status: EmptyMainStatus;
  error?: unknown;
  onRetry: () => void;
}

export function EmptyMain({ status, error, onRetry }: EmptyMainProps) {
  if (status === "loading") {
    return (
      <div className="p-6">
        <LoadingState label="Loading vaults" />
      </div>
    );
  }
  if (status === "error") {
    return (
      <div className="p-6">
        <StateMessage title="Could not load vaults" error={error} onRetry={onRetry} />
      </div>
    );
  }
  if (status === "no-vaults") {
    return (
      <div className="p-6">
        <StateMessage
          title="No vaults registered"
          description="Register a vault with notesmd-cli, then refresh this page."
          onRetry={onRetry}
        />
      </div>
    );
  }
  return (
    <div className="flex h-full items-center justify-center p-6">
      <div className="max-w-md text-center">
        <h2 className="text-lg font-semibold tracking-tight text-foreground">
          Select a note or file
        </h2>
        <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
          Browse a folder in the vault tree to open a note or preview a document, image, media file,
          or search the vault.
        </p>
      </div>
    </div>
  );
}
