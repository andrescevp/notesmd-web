import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  errorResponse,
  HEALTH_WRITABLE,
  installFetch,
  jsonResponse,
  noteResponse,
  ROOT_ENTRIES,
  renderApp,
  treeResponse,
  VAULTS,
} from "./fixtures";

const mermaid = vi.hoisted(() => ({
  initialize: vi.fn(),
  render: vi.fn(),
}));

vi.mock("mermaid", () => ({ default: mermaid }));

beforeEach(() => {
  mermaid.initialize.mockReset();
  mermaid.render.mockReset();
  mermaid.render.mockImplementation(async (id: string) => ({
    svg: `<svg data-testid="mermaid-svg" id="${id}"><text>diagram</text></svg>`,
  }));
});

function installNoteFetch(noteContent: string) {
  return installFetch(({ url }) => {
    const path = url.searchParams.get("path");
    if (url.pathname === "/api/health") {
      return jsonResponse(HEALTH_WRITABLE);
    }
    if (url.pathname === "/api/vaults") {
      return jsonResponse(VAULTS);
    }
    if (url.pathname === "/api/vaults/notes/tree") {
      if (path === "Projects") {
        return jsonResponse(
          treeResponse([{ name: "Note.md", path: "Projects/Note.md", type: "note" }], "Projects"),
        );
      }
      return jsonResponse(treeResponse(ROOT_ENTRIES));
    }
    if (url.pathname === "/api/vaults/notes/note") {
      if (path === "Projects/Note.md") {
        return jsonResponse(noteResponse(path, noteContent));
      }
      if (path === "Inbox.md") {
        return jsonResponse(noteResponse(path, "# Inbox"));
      }
      if (path === "Projects/Alpha.md") {
        return jsonResponse(noteResponse(path, "# Alpha"));
      }
      return errorResponse(404, "not_found", "unknown note");
    }
    if (url.pathname === "/api/vaults/notes/resolve") {
      const name = url.searchParams.get("name");
      if (name === "Projects/Alpha") {
        return jsonResponse({ path: "Projects/Alpha.md", name: "Alpha.md" });
      }
      if (name === "Inbox") {
        return jsonResponse({ path: "Inbox.md", name: "Inbox.md" });
      }
      return errorResponse(404, "not_found", `no note named ${name}`);
    }
    return errorResponse(404, "not_found", "unexpected request");
  });
}

async function openNestedNote(): Promise<HTMLElement> {
  await userEvent.click(await screen.findByRole("button", { name: "Projects" }));
  await userEvent.click(await screen.findByRole("button", { name: "Note.md" }));
  return screen.findByTestId("note-view");
}

describe("markdown rendering", () => {
  it("renders mermaid lazily, follows the theme and rewrites media", async () => {
    const content = [
      "# Rich note",
      "",
      "```mermaid",
      "graph TD",
      "  A --> B",
      "```",
      "",
      "```go",
      'fmt.Println("hi")',
      "```",
      "",
      "```md",
      "[[Fenced wiki]]",
      "```",
      "",
      "[external](https://example.com/docs)",
      "",
      "![chart](assets/chart.png)",
      "",
      "![remote](https://example.com/pic.png)",
      "",
      "![inline](data:image/png;base64,AAAA)",
      "",
      "`[[not a wiki link]]`",
      "",
      "![[image.png]]",
      "",
      "![[clips/demo.mp4]]",
      "",
      "![[audio/song.mp3]]",
      "",
      "<script>window.__xss = true</script>",
    ].join("\n");

    const calls = installNoteFetch(content);
    renderApp();
    await openNestedNote();

    const diagram = await screen.findByTestId("mermaid");
    await waitFor(() => expect(diagram.querySelector("svg")).not.toBeNull());
    expect(within(diagram).getByTestId("mermaid-svg")).toBeInTheDocument();
    expect(mermaid.initialize).toHaveBeenCalledWith(
      expect.objectContaining({
        securityLevel: "strict",
        startOnLoad: false,
        suppressErrorRendering: true,
        theme: "default",
      }),
    );
    expect(mermaid.render).toHaveBeenCalledWith(
      expect.stringContaining("mermaid-"),
      expect.stringContaining("graph TD"),
    );

    const code = document.querySelector("pre code.language-go");
    expect(code).toHaveTextContent('fmt.Println("hi")');

    const external = screen.getByRole("link", { name: "external" });
    expect(external).toHaveAttribute("href", "https://example.com/docs");
    expect(external).toHaveAttribute("target", "_blank");
    expect(external).toHaveAttribute("rel", "noreferrer noopener");

    expect(screen.getByRole("img", { name: "chart" })).toHaveAttribute(
      "src",
      "/api/vaults/notes/file?path=Projects%2Fassets%2Fchart.png",
    );
    expect(screen.getByRole("img", { name: "remote" })).toHaveAttribute(
      "src",
      "https://example.com/pic.png",
    );
    expect(screen.getByRole("img", { name: "inline" })).toHaveAttribute(
      "src",
      "data:image/png;base64,AAAA",
    );
    expect(screen.getByText("[[not a wiki link]]").tagName).toBe("CODE");
    expect(screen.getByText("[[Fenced wiki]]").tagName).toBe("CODE");
    expect(
      calls.some(
        (call) =>
          call.url.pathname.endsWith("/resolve") &&
          call.url.searchParams.get("name") === "Fenced wiki",
      ),
    ).toBe(false);

    expect(screen.getByRole("img", { name: "image.png" })).toHaveAttribute(
      "src",
      "/api/vaults/notes/file?path=Projects%2Fimage.png",
    );

    const video = document.querySelector("video");
    expect(video).toHaveAttribute("controls");
    expect(video).toHaveAttribute("src", "/api/vaults/notes/file?path=Projects%2Fclips%2Fdemo.mp4");

    const audio = document.querySelector("audio");
    expect(audio).toHaveAttribute("controls");
    expect(audio).toHaveAttribute("src", "/api/vaults/notes/file?path=Projects%2Faudio%2Fsong.mp3");

    expect(document.querySelector('[data-testid="markdown-view"] script')).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "Switch to dark theme" }));
    await waitFor(() =>
      expect(mermaid.initialize).toHaveBeenCalledWith(expect.objectContaining({ theme: "dark" })),
    );
  });

  it("opens a relative markdown link through the SPA without leaving the page", async () => {
    installNoteFetch("[Back to the inbox](../Inbox.md)");
    renderApp();
    await openNestedNote();

    const link = await screen.findByRole("link", { name: "Back to the inbox" });
    expect(link).toHaveAttribute("href", "#");
    expect(link).toHaveAttribute("title", "Inbox.md");

    await userEvent.click(link);

    expect(await screen.findByRole("heading", { level: 1, name: "Inbox" })).toBeInTheDocument();
    expect(link).not.toBeInTheDocument();
  });

  it("resolves wiki links, links note embeds and marks unresolved targets", async () => {
    const calls = installNoteFetch(
      [
        "[[Projects/Alpha|Alpha note]]",
        "",
        "[[Projects/Alpha#Acceptance]]",
        "",
        "[[Missing note]]",
        "",
        "![[Inbox]]",
      ].join("\n"),
    );
    renderApp();
    await openNestedNote();

    const alpha = await screen.findByRole("link", { name: "Alpha note" });
    expect(alpha).toHaveAttribute("href", "#");
    expect(alpha).toHaveAttribute("title", "Projects/Alpha.md");
    const heading = await screen.findByRole("link", { name: "Projects/Alpha > Acceptance" });
    expect(heading).toHaveAttribute("title", "Projects/Alpha.md");
    expect(await screen.findByRole("link", { name: "Inbox" })).toHaveAttribute("title", "Inbox.md");

    const unresolved = await screen.findByTitle("Unresolved wiki link: Missing note");
    expect(unresolved.tagName).toBe("SPAN");
    expect(unresolved).toHaveTextContent("Missing note");
    expect(screen.queryByRole("link", { name: "Missing note" })).toBeNull();

    const resolveCalls = calls.filter((call) => call.url.pathname.endsWith("/resolve"));
    expect(resolveCalls.map((call) => call.url.searchParams.get("name")).sort()).toEqual([
      "Inbox",
      "Missing note",
      "Projects/Alpha",
    ]);

    await userEvent.click(alpha);
    expect(await screen.findByRole("heading", { level: 1, name: "Alpha" })).toBeInTheDocument();
  });

  it("removes Mermaid's error container and renders its own alert on failure", async () => {
    let leakedId = "";
    mermaid.render.mockImplementation(async (id: string) => {
      // Mermaid normally leaves #d<id> with a full-width error SVG behind.
      leakedId = `d${id}`;
      const temp = document.createElement("div");
      temp.id = leakedId;
      temp.innerHTML = '<svg width="100%"></svg>';
      document.body.append(temp);
      throw new Error("Parse error on line 3");
    });

    installNoteFetch(["```mermaid", "graph TD", "  A-->", "```"].join("\n"));
    renderApp();
    await openNestedNote();

    const diagram = await screen.findByTestId("mermaid");
    const alert = await within(diagram).findByRole("alert");
    expect(alert).toHaveTextContent("Diagram error: Parse error on line 3");
    expect(within(diagram).getByText(/graph TD/)).toBeInTheDocument();
    expect(mermaid.initialize).toHaveBeenCalledWith(
      expect.objectContaining({ suppressErrorRendering: true }),
    );

    await waitFor(() => expect(document.getElementById(leakedId)).toBeNull());
    expect(document.querySelector('[id^="dmermaid-"]')).toBeNull();
  });

  it("refuses links and media that escape the vault", async () => {
    installNoteFetch(
      ["[escape](../../../etc/passwd.md)", "", "![secret](../../../secret.png)"].join("\n"),
    );
    renderApp();
    await openNestedNote();

    const unsafeLink = await screen.findByTitle("Unsafe link: ../../../etc/passwd.md");
    expect(unsafeLink.tagName).toBe("SPAN");
    expect(unsafeLink.closest("a")).toBeNull();
    expect(screen.queryByRole("link", { name: "escape" })).toBeNull();

    const unsafeMedia = await screen.findByTitle("Unsafe media path: ../../../secret.png");
    expect(unsafeMedia.tagName).toBe("SPAN");
    expect(screen.queryByRole("img", { name: "secret" })).toBeNull();
  });
});
