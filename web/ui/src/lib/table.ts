export const MAX_TABLE_ROWS = 200;
export const MAX_TABLE_COLUMNS = 40;

export interface CappedTable {
  rows: string[][];
  truncatedRows: boolean;
  truncatedColumns: boolean;
}

function cellText(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  return String(value);
}

/**
 * Bounds a parsed sheet for rendering and stringifies its cells. The full
 * input is inspected for width so the truncation notice is accurate.
 */
export function capTable(
  input: readonly (readonly unknown[])[],
  maxRows = MAX_TABLE_ROWS,
  maxColumns = MAX_TABLE_COLUMNS,
): CappedTable {
  return {
    rows: input.slice(0, maxRows).map((row) => row.slice(0, maxColumns).map(cellText)),
    truncatedRows: input.length > maxRows,
    truncatedColumns: input.some((row) => row.length > maxColumns),
  };
}
