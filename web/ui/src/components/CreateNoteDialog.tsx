import { type FormEvent, useEffect, useRef, useState } from "react";
import { ApiError } from "../api/client";
import { useCreateNote } from "../api/hooks";
import type { CreateMode } from "../api/types";
import { cn } from "../lib/cn";
import { errorMessage, formatBytes } from "../lib/format";
import { CloseIcon } from "./Icons";
import { Button, IconButton } from "./ui";

/** The Go API caps note content at 96 KiB because the CLI receives it as an argv value. */
const CONTENT_LIMIT_BYTES = 96 * 1024;
const NAME_LIMIT = 200;

export interface CreateNoteDialogProps {
  vault: string;
  writeEnabled: boolean;
  onClose: () => void;
  onCreated: (name: string) => void;
}

function contentBytes(value: string): number {
  return new TextEncoder().encode(value).length;
}

function hasControlCharacters(value: string): boolean {
  for (const character of value) {
    const code = character.codePointAt(0);
    if (code !== undefined && (code < 0x20 || code === 0x7f)) {
      return true;
    }
  }
  return false;
}

function validateName(value: string): string | null {
  if (!value) {
    return "Enter a note name.";
  }
  if (value.length > NAME_LIMIT) {
    return `Note names are limited to ${NAME_LIMIT} characters.`;
  }
  if (hasControlCharacters(value)) {
    return "Remove control characters from the note name.";
  }
  if (value.startsWith("/")) {
    return "Use a path relative to the vault root.";
  }
  if (value.split("/").some((segment) => segment === "..")) {
    return "Paths cannot contain “..” segments.";
  }
  return null;
}

function validateContent(value: string): string | null {
  const bytes = contentBytes(value);
  if (bytes > CONTENT_LIMIT_BYTES) {
    return `Content is ${formatBytes(bytes)}. The limit is 96 KiB (98,304 bytes).`;
  }
  return null;
}

function createErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 413 || error.code === "too_large") {
      return "The note content is too large. Keep it under 96 KiB (98,304 bytes).";
    }
    if (error.status === 403) {
      return "Writes are disabled on this server. Restart it with --allow-write.";
    }
    if (error.code === "invalid_path" || error.code === "invalid_name") {
      return "The note name is not valid. Use a relative path without “..” segments.";
    }
    return error.message;
  }
  return errorMessage(error);
}

export function CreateNoteDialog({
  vault,
  writeEnabled,
  onClose,
  onCreated,
}: CreateNoteDialogProps) {
  const create = useCreateNote(vault);
  const [name, setName] = useState("");
  const [content, setContent] = useState("");
  const [mode, setMode] = useState<CreateMode>("error");
  const [attempted, setAttempted] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    nameRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const trimmedName = name.trim();
  const nameError = validateName(trimmedName);
  const contentError = validateContent(content);
  const shownNameError = attempted ? nameError : null;
  const bytesUsed = contentBytes(content);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAttempted(true);
    if (!writeEnabled || create.isPending || nameError || contentError) {
      return;
    }
    create.mutate(
      { name: trimmedName, content, mode },
      {
        onSuccess: (result) => {
          onCreated(result.name || trimmedName);
        },
      },
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center">
      <button
        type="button"
        tabIndex={-1}
        aria-label="Close dialog"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-foreground/40"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-note-title"
        data-testid="create-note-dialog"
        className="relative flex max-h-full w-full max-w-lg flex-col overflow-y-auto rounded-xl border border-border bg-background p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="create-note-title"
              className="text-lg font-semibold tracking-tight text-foreground"
            >
              New note
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Creates a note in <span className="font-medium text-foreground">{vault}</span>.
            </p>
          </div>
          <IconButton label="Close dialog" onClick={onClose} className="border-transparent">
            <CloseIcon className="size-4" />
          </IconButton>
        </div>

        {writeEnabled ? null : (
          <p className="mt-4 rounded-md border border-border bg-muted px-3 py-2 text-sm leading-5 text-foreground">
            Writes are disabled. Start the server with{" "}
            <code className="rounded-sm bg-background px-1 py-0.5 font-mono text-xs">
              --allow-write
            </code>{" "}
            and refresh to create notes.
          </p>
        )}

        <form className="mt-4" onSubmit={handleSubmit} noValidate>
          <fieldset disabled={!writeEnabled} className="space-y-4">
            <div>
              <label
                htmlFor="note-name"
                className="mb-1.5 block text-sm font-medium text-foreground"
              >
                Note name
              </label>
              <input
                ref={nameRef}
                id="note-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Folder/Note"
                autoComplete="off"
                spellCheck={false}
                aria-invalid={shownNameError ? true : undefined}
                aria-describedby={shownNameError ? "note-name-error" : "note-name-help"}
                className={cn(
                  "h-9 w-full rounded-md border bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground",
                  shownNameError ? "border-destructive" : "border-input",
                )}
              />
              {shownNameError ? (
                <p id="note-name-error" role="alert" className="mt-1.5 text-xs text-foreground">
                  {shownNameError}
                </p>
              ) : (
                <p id="note-name-help" className="mt-1.5 text-xs text-muted-foreground">
                  Relative to the vault root. The CLI applies the vault default folder.
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="note-mode"
                className="mb-1.5 block text-sm font-medium text-foreground"
              >
                If the note already exists
              </label>
              <select
                id="note-mode"
                value={mode}
                onChange={(event) => setMode(event.target.value as CreateMode)}
                className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm text-foreground"
              >
                <option value="error">Leave the existing note unchanged (default)</option>
                <option value="append">Append the new content</option>
                <option value="overwrite">Overwrite the note</option>
              </select>
            </div>

            <div>
              <div className="mb-1.5 flex items-baseline justify-between gap-3">
                <label htmlFor="note-content" className="block text-sm font-medium text-foreground">
                  Content
                </label>
                <span className="font-mono text-[11px] text-muted-foreground">
                  {formatBytes(bytesUsed)} / 96 KiB
                </span>
              </div>
              <textarea
                id="note-content"
                value={content}
                onChange={(event) => setContent(event.target.value)}
                maxLength={CONTENT_LIMIT_BYTES}
                rows={7}
                placeholder="# Heading"
                spellCheck={false}
                aria-invalid={contentError ? true : undefined}
                aria-describedby={contentError ? "note-content-error" : "note-content-help"}
                className={cn(
                  "min-h-28 w-full resize-y rounded-md border bg-background px-3 py-2 font-mono text-sm leading-6 text-foreground placeholder:text-muted-foreground",
                  contentError ? "border-destructive" : "border-input",
                )}
              />
              {contentError ? (
                <p id="note-content-error" role="alert" className="mt-1.5 text-xs text-foreground">
                  {contentError}
                </p>
              ) : (
                <p id="note-content-help" className="mt-1.5 text-xs text-muted-foreground">
                  Markdown, up to 96 KiB (98,304 bytes).
                </p>
              )}
            </div>
          </fieldset>

          {create.isError ? (
            <p role="alert" className="mt-4 text-sm leading-5 text-foreground">
              {createErrorMessage(create.error)}
            </p>
          ) : null}

          <div className="mt-5 flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={!writeEnabled || create.isPending}>
              {create.isPending ? "Creating…" : "Create note"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
