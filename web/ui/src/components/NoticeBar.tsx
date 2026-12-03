import { CloseIcon } from "./Icons";
import { IconButton } from "./ui";

export interface NoticeBarProps {
  message: string;
  onDismiss: () => void;
}

/** Transient status line under the header (created, saved, daily note). */
export function NoticeBar({ message, onDismiss }: NoticeBarProps) {
  return (
    <div
      role="status"
      className="flex shrink-0 items-center gap-2 border-b border-border bg-muted px-4 py-2 text-sm text-foreground md:px-8"
    >
      <span className="min-w-0 flex-1">{message}</span>
      <IconButton label="Dismiss message" onClick={onDismiss} className="size-7 border-transparent">
        <CloseIcon className="size-3.5" />
      </IconButton>
    </div>
  );
}
