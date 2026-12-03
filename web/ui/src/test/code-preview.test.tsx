import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { CodePreview, MAX_CODE_CHARS, prepareCodeText } from "../components/previews/CodePreview";
import { errorResponse, installFetch } from "./fixtures";

function renderPreview(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const name = path.split("/").pop() ?? path;
  return render(
    <QueryClientProvider client={client}>
      <CodePreview
        vault="notes"
        path={path}
        name={name}
        url={`/api/vaults/notes/file?path=${encodeURIComponent(path)}`}
      />
    </QueryClientProvider>,
  );
}

function textResponse(body: string): Response {
  return new Response(body, {
    status: 200,
    headers: { "Content-Type": "text/plain" },
  });
}

describe("code preview", () => {
  it("pretty-prints JSON and highlights it asynchronously", async () => {
    installFetch(() => textResponse('{"name":"alpha","count":2}'));

    renderPreview("notes/data.json");

    const preview = await screen.findByTestId("text-preview");
    expect(screen.getByTestId("code-language")).toHaveTextContent("JSON");
    expect(preview).toHaveTextContent('"name": "alpha"');
    expect(preview).toHaveTextContent('"count": 2');

    await waitFor(() => expect(preview.querySelector(".hljs-attr")).not.toBeNull());
    expect(preview.querySelector(".hljs-string")).not.toBeNull();
    expect(preview.querySelector(".hljs-number")).not.toBeNull();
    expect(screen.queryByText("Highlighting code")).toBeNull();
  });

  it("highlights YAML and XML source", async () => {
    installFetch(() => textResponse("name: alpha\ncount: 2"));
    const yaml = renderPreview("config/settings.yaml");

    const yamlPreview = await screen.findByTestId("text-preview");
    expect(screen.getByTestId("code-language")).toHaveTextContent("YAML");
    await waitFor(() => expect(yamlPreview.querySelector(".hljs-attr")).not.toBeNull());
    yaml.unmount();

    installFetch(() => textResponse('<note id="1">alpha</note>'));
    renderPreview("feeds/index.xml");

    const xmlPreview = await screen.findByTestId("text-preview");
    expect(screen.getByTestId("code-language")).toHaveTextContent("XML");
    await waitFor(() => expect(xmlPreview.querySelector(".hljs-tag")).not.toBeNull());
    expect(xmlPreview.querySelector(".hljs-name")).not.toBeNull();
  });

  it("renders plain text without waiting for a highlighter", async () => {
    installFetch(() => textResponse("just some log output"));

    renderPreview("logs/app.log");

    const preview = await screen.findByTestId("text-preview");
    expect(screen.getByTestId("code-language")).toHaveTextContent("Plain text");
    expect(preview).toHaveTextContent("just some log output");
    await waitFor(() => expect(screen.queryByText("Highlighting code")).toBeNull());
    expect(preview.querySelector(".hljs-keyword")).toBeNull();
  });

  it("caps the displayed source and offers a download", async () => {
    installFetch(() => textResponse("x".repeat(MAX_CODE_CHARS + 10)));

    renderPreview("logs/huge.log");

    const preview = await screen.findByTestId("text-preview");
    expect(preview.textContent).toHaveLength(MAX_CODE_CHARS);
    expect(screen.getByText(/Showing the first 200,000 characters/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Download" })).toHaveAttribute("download", "huge.log");
  });

  it("caps JSON after pretty-printing expands it", () => {
    const raw = JSON.stringify(Array.from({ length: 30_000 }, (_, index) => index));
    expect(raw.length).toBeLessThan(MAX_CODE_CHARS);

    const prepared = prepareCodeText(raw, "notes/large.json");

    expect(prepared.truncated).toBe(true);
    expect(prepared.text).toHaveLength(MAX_CODE_CHARS);
    expect(prepared.text.startsWith("[\n  0,")).toBe(true);
  });

  it("surfaces fetch failures with a retry action", async () => {
    installFetch(() => errorResponse(500, "io_error", "read failed"));

    renderPreview("notes/broken.json");

    expect(await screen.findByText("Could not preview this file")).toBeInTheDocument();
    expect(screen.getByText("read failed")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });
});
