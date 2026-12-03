import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { HighlightText } from "../components/HighlightText";

describe("HighlightText", () => {
  it("wraps every case-insensitive match in a mark element", () => {
    render(
      <div data-testid="host">
        <HighlightText text="Term and TERM" query="term" />
      </div>,
    );

    const host = screen.getByTestId("host");
    expect(host.querySelectorAll("mark")).toHaveLength(2);
    expect(host).toHaveTextContent("Term and TERM");
  });

  it("renders plain text for a blank query", () => {
    render(
      <div data-testid="host">
        <HighlightText text="Term" query="   " />
      </div>,
    );

    expect(screen.getByTestId("host").querySelectorAll("mark")).toHaveLength(0);
  });
});
