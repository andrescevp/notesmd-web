import type { SearchCall } from "../api/hooks";
import { useSearch } from "../api/hooks";
import { HighlightText } from "./HighlightText";
import { ChevronLeftIcon, ChevronRightIcon } from "./Icons";
import { LoadingState, StateMessage } from "./StateMessage";
import { Badge, Button } from "./ui";

export interface SearchResultsProps {
  vault: string;
  call: SearchCall;
  onPageChange: (page: number) => void;
  onOpenNote: (path: string) => void;
}

export function SearchResults({ vault, call, onPageChange, onOpenNote }: SearchResultsProps) {
  const results = useSearch(vault, call);

  if (results.isPending) {
    return (
      <div className="mx-auto w-full max-w-4xl px-4 py-6 md:px-8">
        <LoadingState label="Searching the vault" />
      </div>
    );
  }

  if (results.isError) {
    return (
      <div className="mx-auto w-full max-w-4xl px-4 py-6 md:px-8">
        <StateMessage
          title="Search failed"
          error={results.error}
          onRetry={() => void results.refetch()}
        />
      </div>
    );
  }

  const data = results.data;
  if (!data) {
    return null;
  }

  const totalPages = Math.max(1, Math.ceil(data.total / data.pageSize));

  return (
    <section
      aria-labelledby="search-heading"
      data-testid="search-results"
      className="mx-auto w-full max-w-4xl px-4 py-6 md:px-8"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="search-heading" className="text-lg font-semibold tracking-tight text-foreground">
          Results for “{data.query}”
        </h2>
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {data.total} {data.total === 1 ? "match" : "matches"}
        </p>
      </div>

      {data.results.length === 0 ? (
        <div className="mt-6">
          <StateMessage
            title="No matches"
            description={`Nothing in this vault matched “${data.query}”.`}
          />
        </div>
      ) : (
        <>
          <ol className="mt-4 space-y-2">
            {data.results.map((result) => (
              <li key={`${result.file}:${result.line}:${result.content.slice(0, 24)}`}>
                <button
                  type="button"
                  onClick={() => onOpenNote(result.file)}
                  className="group w-full rounded-lg border border-border bg-card px-3 py-2.5 text-left transition-colors hover:bg-muted/50"
                >
                  <span className="flex items-center gap-2 text-[11px] text-muted-foreground">
                    <span
                      data-testid="search-file"
                      className="truncate font-mono text-xs text-foreground"
                    >
                      <HighlightText text={result.file} query={data.query} />
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="shrink-0">line {result.line}</span>
                    <Badge className="ml-auto">{result.matchType}</Badge>
                  </span>
                  <span
                    data-testid="search-snippet"
                    className="mt-1 block line-clamp-2 text-sm leading-5 text-foreground"
                  >
                    <HighlightText text={result.content} query={data.query} />
                  </span>
                </button>
              </li>
            ))}
          </ol>

          <div className="mt-6 flex items-center justify-between border-t border-border pt-4">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onPageChange(data.page - 1)}
              disabled={data.page <= 1}
            >
              <ChevronLeftIcon className="size-3.5" />
              Previous
            </Button>
            <p className="text-xs text-muted-foreground">
              Page {data.page} of {totalPages}
            </p>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onPageChange(data.page + 1)}
              disabled={!data.hasMore}
            >
              Next
              <ChevronRightIcon className="size-3.5" />
            </Button>
          </div>
        </>
      )}
    </section>
  );
}
