import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { DataTable } from "../components/previews/DataTable";

describe("data table", () => {
  it("scrolls wide content instead of compressing cells", () => {
    render(
      <DataTable
        rows={[
          ["name", "notes"],
          ["alpha", "a very long cell value that must not wrap"],
        ]}
        label="Sample table"
      />,
    );

    const scroller = screen.getByTestId("data-table");
    expect(scroller).toHaveClass("overflow-auto");
    expect(scroller).toHaveClass("max-h-[70vh]");

    const table = screen.getByRole("table", { name: "Sample table" });
    expect(table).toHaveClass("w-max");
    expect(table).toHaveClass("min-w-full");

    expect(screen.getByRole("columnheader", { name: "name" })).toHaveClass("whitespace-nowrap");
    expect(screen.getByRole("cell", { name: "alpha" })).toHaveClass("whitespace-nowrap");
  });

  it("keeps the row and column caps with a download hint", () => {
    const rows = Array.from({ length: 205 }, (_, row) =>
      Array.from({ length: 45 }, (_, column) => `${row}:${column}`),
    );

    render(<DataTable rows={rows} label="Capped table" />);

    expect(screen.getAllByRole("row")).toHaveLength(200);
    expect(screen.getByRole("columnheader", { name: "0:0" })).toBeInTheDocument();
    expect(screen.getByText(/first 200 rows and first 40 columns/i)).toBeInTheDocument();
  });
});
