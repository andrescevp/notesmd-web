import { describe, expect, it } from "vitest";

import { capTable, MAX_TABLE_COLUMNS, MAX_TABLE_ROWS } from "./table";

describe("capTable", () => {
  it("keeps the leading rows and columns and converts cells to text", () => {
    const table = capTable([
      ["name", "count", "when"],
      ["alpha", 2, new Date("2026-12-03T00:00:00Z")],
      ["beta", null, true],
    ]);

    expect(table.rows).toEqual([
      ["name", "count", "when"],
      ["alpha", "2", "2026-12-03"],
      ["beta", "", "true"],
    ]);
    expect(table.truncatedRows).toBe(false);
    expect(table.truncatedColumns).toBe(false);
  });

  it("flags truncated rows without copying the tail", () => {
    const rows = Array.from({ length: MAX_TABLE_ROWS + 5 }, (_, index) => [index]);
    const table = capTable(rows);

    expect(table.rows).toHaveLength(MAX_TABLE_ROWS);
    expect(table.rows.at(-1)).toEqual([String(MAX_TABLE_ROWS - 1)]);
    expect(table.truncatedRows).toBe(true);
  });

  it("flags truncated columns from any row", () => {
    const wide = Array.from({ length: MAX_TABLE_COLUMNS + 2 }, (_, index) => index);
    const table = capTable([wide]);

    expect(table.rows[0]).toHaveLength(MAX_TABLE_COLUMNS);
    expect(table.truncatedColumns).toBe(true);
  });

  it("returns empty rows for an empty sheet", () => {
    expect(capTable([])).toEqual({
      rows: [],
      truncatedRows: false,
      truncatedColumns: false,
    });
  });
});
