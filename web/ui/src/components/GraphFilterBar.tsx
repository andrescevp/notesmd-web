import { useId } from "react";
import { Button } from "./ui";

/** Sentinel select value meaning "no folder/tag filter". */
export const ALL = "*";

export interface GraphFilterBarProps {
  query: string;
  onQueryChange: (value: string) => void;
  /** Already normalised to the current folder list (or ALL). */
  folder: string;
  folders: string[];
  onFolderChange: (value: string) => void;
  /** Already normalised to the current tag list (or ALL). */
  tag: string;
  tags: string[];
  onTagChange: (value: string) => void;
  orphansOnly: boolean;
  onOrphansOnlyChange: (value: boolean) => void;
  filtersActive: boolean;
  onReset: () => void;
}

/** Search, folder, tag and orphan controls for the graph view. */
export function GraphFilterBar({
  query,
  onQueryChange,
  folder,
  folders,
  onFolderChange,
  tag,
  tags,
  onTagChange,
  orphansOnly,
  onOrphansOnlyChange,
  filtersActive,
  onReset,
}: GraphFilterBarProps) {
  const searchId = useId();
  const folderId = useId();
  const tagId = useId();
  const rootFolders = folders.filter((entry) => entry !== "");

  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="min-w-48 flex-1">
        <label htmlFor={searchId} className="mb-1 block text-xs font-medium text-muted-foreground">
          Search graph
        </label>
        <input
          id={searchId}
          type="search"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder="Title, path or #tag"
          className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm text-foreground placeholder:text-muted-foreground"
        />
      </div>
      <div>
        <label htmlFor={folderId} className="mb-1 block text-xs font-medium text-muted-foreground">
          Folder
        </label>
        <select
          id={folderId}
          value={folder}
          onChange={(event) => onFolderChange(event.target.value)}
          className="h-9 min-w-36 rounded-md border border-input bg-background px-2.5 text-sm text-foreground"
        >
          <option value={ALL}>All folders</option>
          {folders.includes("") ? <option value="">/ (root)</option> : null}
          {rootFolders.map((entry) => (
            <option key={entry} value={entry}>
              {entry}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor={tagId} className="mb-1 block text-xs font-medium text-muted-foreground">
          Tag
        </label>
        <select
          id={tagId}
          value={tag}
          onChange={(event) => onTagChange(event.target.value)}
          className="h-9 min-w-32 rounded-md border border-input bg-background px-2.5 text-sm text-foreground"
        >
          <option value={ALL}>All tags</option>
          {tags.map((entry) => (
            <option key={entry} value={entry}>
              #{entry}
            </option>
          ))}
        </select>
      </div>
      <label className="flex h-9 items-center gap-2 text-sm text-foreground">
        <input
          type="checkbox"
          checked={orphansOnly}
          onChange={(event) => onOrphansOnlyChange(event.target.checked)}
          className="size-4 rounded border-input accent-primary"
        />
        Orphans only
      </label>
      <Button size="sm" variant="secondary" onClick={onReset} disabled={!filtersActive}>
        Reset
      </Button>
    </div>
  );
}

export default GraphFilterBar;
