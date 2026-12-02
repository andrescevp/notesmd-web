import type { ReactNode } from "react";
import type { Vault } from "../api/types";
import { cn } from "../lib/cn";
import { errorMessage } from "../lib/format";
import { canWrite, type WriteState } from "../lib/write-state";
import { CalendarIcon, CloseIcon, PlusIcon } from "./Icons";
import { Button, IconButton } from "./ui";

export interface SidebarProps {
  vaults: Vault[];
  vault: string | null;
  vaultsLoading: boolean;
  vaultsError: unknown;
  onRetryVaults: () => void;
  onSelectVault: (name: string) => void;
  writeState: WriteState;
  onNewNote: () => void;
  onDailyNote: () => void;
  dailyPending: boolean;
  dailyError: unknown;
  open: boolean;
  onClose: () => void;
  children: ReactNode;
}

export function Sidebar({
  vaults,
  vault,
  vaultsLoading,
  vaultsError,
  onRetryVaults,
  onSelectVault,
  writeState,
  onNewNote,
  onDailyNote,
  dailyPending,
  dailyError,
  open,
  onClose,
  children,
}: SidebarProps) {
  const writesEnabled = canWrite(writeState);
  const actionsDisabled = !writesEnabled || vault === null;
  const selectedVault = vaults.find((entry) => entry.name === vault);

  return (
    <>
      {open ? (
        <button
          type="button"
          aria-label="Close vault navigation"
          onClick={onClose}
          className="fixed inset-x-0 bottom-0 top-14 z-30 bg-foreground/30 md:hidden"
        />
      ) : null}
      <aside
        aria-label="Vault navigation"
        className={cn(
          "fixed bottom-0 left-0 top-14 z-40 flex w-72 shrink-0 flex-col border-r border-border bg-background transition-transform duration-150 md:static md:top-auto md:bottom-auto md:z-auto md:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="shrink-0 space-y-3 border-b border-border p-4">
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <label
                htmlFor="vault-select"
                className="mb-1.5 block text-xs font-medium text-muted-foreground"
              >
                Vault
              </label>
              <select
                id="vault-select"
                data-testid="vault-select"
                value={vault ?? ""}
                onChange={(event) => onSelectVault(event.target.value)}
                disabled={vaultsLoading || vaults.length === 0}
                className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm text-foreground disabled:cursor-not-allowed disabled:opacity-50"
              >
                {vaults.length === 0 ? (
                  <option value="">
                    {vaultsLoading ? "Loading vaults…" : "No vaults registered"}
                  </option>
                ) : null}
                {vaults.map((entry) => (
                  <option key={entry.name} value={entry.name}>
                    {entry.name}
                  </option>
                ))}
              </select>
              {selectedVault ? (
                <p
                  className="mt-1 truncate font-mono text-[11px] text-muted-foreground"
                  title={selectedVault.path}
                >
                  {selectedVault.path}
                </p>
              ) : null}
            </div>
            <IconButton label="Close navigation" onClick={onClose} className="mt-6 md:hidden">
              <CloseIcon className="size-4" />
            </IconButton>
          </div>

          {vaultsError ? (
            <div className="rounded-md border border-destructive/40 bg-destructive/5 px-2.5 py-2">
              <p role="alert" className="text-xs leading-5 text-foreground">
                {errorMessage(vaultsError)}
              </p>
              <button
                type="button"
                onClick={onRetryVaults}
                className="mt-1 text-xs font-medium text-foreground underline underline-offset-2"
              >
                Retry
              </button>
            </div>
          ) : null}

          <div className="flex gap-2">
            <Button
              variant="primary"
              size="sm"
              onClick={onNewNote}
              disabled={actionsDisabled}
              className="flex-1"
              data-testid="create-note-button"
            >
              <PlusIcon className="size-3.5" />
              New note
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={onDailyNote}
              disabled={actionsDisabled || dailyPending}
              className="flex-1"
              data-testid="daily-note-button"
            >
              <CalendarIcon className="size-3.5" />
              {dailyPending ? "Opening…" : "Daily note"}
            </Button>
          </div>

          {writeState === "disabled" ? (
            <p className="text-xs leading-5 text-muted-foreground">
              Read-only mode: writes are disabled on the server. Start it with{" "}
              <code className="rounded-sm bg-muted px-1 py-0.5 font-mono text-[11px] text-foreground">
                --allow-write
              </code>{" "}
              to create notes.
            </p>
          ) : null}
          {writeState === "checking" ? (
            <p className="text-xs leading-5 text-muted-foreground">Checking write access…</p>
          ) : null}
          {writeState === "unknown" ? (
            <p className="text-xs leading-5 text-muted-foreground">
              Write access could not be verified. Use Refresh in the header to retry.
            </p>
          ) : null}
          {dailyError ? (
            <p role="alert" className="text-xs leading-5 text-foreground">
              {errorMessage(dailyError)}
            </p>
          ) : null}
        </div>

        <div className="flex min-h-0 flex-1 flex-col">{children}</div>
      </aside>
    </>
  );
}
