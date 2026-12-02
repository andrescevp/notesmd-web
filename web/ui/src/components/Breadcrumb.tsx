import { cn } from "../lib/cn";
import { ChevronRightIcon } from "./Icons";

export interface BreadcrumbProps {
  segments: string[];
  onNavigate: (path: string) => void;
}

export function Breadcrumb({ segments, onNavigate }: BreadcrumbProps) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-0.5 text-xs">
        <li>
          <button
            type="button"
            onClick={() => onNavigate("")}
            aria-current={segments.length === 0 ? "page" : undefined}
            className={cn(
              "rounded-sm px-1.5 py-0.5 hover:bg-muted",
              segments.length === 0 ? "font-medium text-foreground" : "text-muted-foreground",
            )}
          >
            Root
          </button>
        </li>
        {segments.map((segment, index) => {
          const target = segments.slice(0, index + 1).join("/");
          const isCurrent = index === segments.length - 1;
          return (
            <li key={target} className="flex min-w-0 items-center gap-0.5">
              <ChevronRightIcon className="size-3 shrink-0 text-muted-foreground" />
              <button
                type="button"
                onClick={() => onNavigate(target)}
                title={target}
                aria-current={isCurrent ? "page" : undefined}
                className={cn(
                  "max-w-36 truncate rounded-sm px-1.5 py-0.5 hover:bg-muted",
                  isCurrent ? "font-medium text-foreground" : "text-muted-foreground",
                )}
              >
                {segment}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
