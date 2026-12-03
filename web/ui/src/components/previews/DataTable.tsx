// biome-ignore-all lint/suspicious/noArrayIndexKey: parsed sheets have no stable row identity and rows are never reordered.
import { capTable, MAX_TABLE_COLUMNS, MAX_TABLE_ROWS } from "../../lib/table";

export interface DataTableProps {
  rows: readonly (readonly unknown[])[];
  label: string;
}

/**
 * Renders parsed sheet rows as React nodes (never HTML). The first row is
 * treated as a header when the sheet has more than one row. Cells keep their
 * content width and the container scrolls, so wide sheets stay readable
 * instead of collapsing into unreadable columns.
 */
export function DataTable({ rows, label }: DataTableProps) {
  const table = capTable(rows);

  if (table.rows.length === 0) {
    return <p className="text-sm text-muted-foreground">This file has no rows.</p>;
  }

  const limits = [
    table.truncatedRows ? `first ${MAX_TABLE_ROWS} rows` : "",
    table.truncatedColumns ? `first ${MAX_TABLE_COLUMNS} columns` : "",
  ].filter(Boolean);
  const hasHeader = table.rows.length > 1;

  return (
    <div className="space-y-2">
      <div
        data-testid="data-table"
        className="max-h-[70vh] overflow-auto rounded-md border border-border"
      >
        <table className="w-max min-w-full border-collapse text-sm" aria-label={label}>
          <tbody>
            {table.rows.map((row, rowIndex) => (
              <tr
                key={rowIndex}
                className={rowIndex === 0 && hasHeader ? "bg-muted font-medium" : undefined}
              >
                {row.map((cell, columnIndex) =>
                  rowIndex === 0 && hasHeader ? (
                    <th
                      key={columnIndex}
                      scope="col"
                      className="whitespace-nowrap border border-border px-2 py-1 text-left align-top"
                    >
                      {cell}
                    </th>
                  ) : (
                    <td
                      key={columnIndex}
                      className="whitespace-nowrap border border-border px-2 py-1 align-top"
                    >
                      {cell}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {limits.length > 0 ? (
        <p className="text-[11px] leading-4 text-muted-foreground">
          Showing the {limits.join(" and ")}. Download the file to see everything.
        </p>
      ) : null}
    </div>
  );
}
