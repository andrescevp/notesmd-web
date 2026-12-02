import { SearchIcon } from "./Icons";
import { Button } from "./ui";

export interface SearchBarProps {
  value: string;
  active: boolean;
  disabled: boolean;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onClear: () => void;
}

export function SearchBar({
  value,
  active,
  disabled,
  onChange,
  onSubmit,
  onClear,
}: SearchBarProps) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
      className="mx-auto w-full max-w-4xl"
    >
      <label
        htmlFor="search-input"
        className="mb-1.5 block text-xs font-medium text-muted-foreground"
      >
        Search notes
      </label>
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            id="search-input"
            data-testid="search-input"
            type="search"
            value={value}
            disabled={disabled}
            autoComplete="off"
            spellCheck={false}
            placeholder={disabled ? "Select a vault first" : "Search vault contents"}
            onChange={(event) => onChange(event.target.value)}
            className="h-9 w-full rounded-md border border-input bg-background pl-8 pr-3 text-sm text-foreground placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50"
          />
        </div>
        <Button type="submit" variant="primary" disabled={disabled || value.trim().length === 0}>
          <SearchIcon className="size-4" />
          Search
        </Button>
        {active || value ? (
          <Button variant="ghost" onClick={onClear}>
            Clear
          </Button>
        ) : null}
      </div>
    </form>
  );
}
