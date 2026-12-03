import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import type { TreeEntry } from "../api/types";
import { FileView } from "../components/FileView";
import { FILE_WIDTH_KEY } from "../lib/file-width";
import { installFetch } from "./fixtures";

function fileEntry(path: string): TreeEntry {
  return {
    name: path.split("/").pop() ?? path,
    path,
    type: "file",
    size: 4096,
    modified: "2026-12-02T18:00:00Z",
  };
}

function renderFile(entry: TreeEntry) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <FileView vault="notes" entry={entry} />
    </QueryClientProvider>,
  );
}

describe("preview width", () => {
  it("defaults to wide and persists the selected width", async () => {
    installFetch(() => new Response("unused", { status: 200 }));
    const view = renderFile(fileEntry("assets/chart.png"));

    const select = screen.getByTestId("file-width");
    expect(select).toHaveAccessibleName("Preview width");
    expect(select).toHaveValue("wide");
    expect(screen.getByTestId("file-view")).toHaveClass("max-w-5xl");

    await userEvent.selectOptions(select, "narrow");

    expect(screen.getByTestId("file-view")).toHaveClass("max-w-3xl");
    expect(screen.getByTestId("file-view")).not.toHaveClass("max-w-5xl");
    expect(window.localStorage.getItem(FILE_WIDTH_KEY)).toBe("narrow");
    view.unmount();

    renderFile(fileEntry("assets/chart.png"));
    expect(screen.getByTestId("file-width")).toHaveValue("narrow");
    expect(screen.getByTestId("file-view")).toHaveClass("max-w-3xl");
  });

  it("supports the full width option", async () => {
    installFetch(() => new Response("unused", { status: 200 }));
    renderFile(fileEntry("assets/chart.png"));

    await userEvent.selectOptions(screen.getByTestId("file-width"), "full");

    expect(screen.getByTestId("file-view")).toHaveClass("max-w-none");
    expect(window.localStorage.getItem(FILE_WIDTH_KEY)).toBe("full");
  });
});
