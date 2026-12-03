import { describe, expect, it } from "vitest";

import { remarkWikiLinks } from "./remark-wiki";
import { wikiFileUrl, wikiNoteUrl } from "./wiki";

interface MdNode {
  type: string;
  value?: string;
  url?: string;
  alt?: string | null;
  title?: string | null;
  children?: MdNode[];
}

function transform(children: MdNode[]): MdNode[] {
  const root: MdNode = { type: "root", children };
  remarkWikiLinks()(root);
  return root.children ?? [];
}

describe("remarkWikiLinks", () => {
  it("rewrites every wiki link inside one text node", () => {
    const nodes = transform([{ type: "text", value: "a [[One]] b [[Two|alias]] c" }]);

    expect(nodes.map((node) => node.type)).toEqual(["text", "link", "text", "link", "text"]);
    expect(nodes[0]?.value).toBe("a ");
    expect(nodes[1]?.url).toBe(wikiNoteUrl("One"));
    expect(nodes[1]?.children?.[0]?.value).toBe("One");
    expect(nodes[3]?.url).toBe(wikiNoteUrl("Two"));
    expect(nodes[3]?.children?.[0]?.value).toBe("alias");
    expect(nodes[4]?.value).toBe(" c");
  });

  it("drops the heading from the target and shows it in the label", () => {
    const [link] = transform([{ type: "text", value: "[[Projects/Alpha#Acceptance]]" }]);

    expect(link?.url).toBe(wikiNoteUrl("Projects/Alpha"));
    expect(link?.children?.[0]?.value).toBe("Projects/Alpha > Acceptance");
  });

  it("turns an embedded asset into a media node", () => {
    const [image] = transform([{ type: "text", value: "![[image.png]]" }]);

    expect(image).toMatchObject({
      type: "image",
      url: wikiFileUrl("image.png"),
      alt: "image.png",
    });
  });

  it("turns an embedded note into a link, not an image", () => {
    const [link] = transform([{ type: "text", value: "![[Inbox]]" }]);

    expect(link?.type).toBe("link");
    expect(link?.url).toBe(wikiNoteUrl("Inbox"));
    expect(link?.children?.[0]?.value).toBe("Inbox");
  });

  it("leaves fenced and inline code untouched", () => {
    const fenced: MdNode = { type: "code", value: "[[Fenced wiki]]" };
    const inline: MdNode = { type: "inlineCode", value: "[[Inline wiki]]" };
    const tree: MdNode = { type: "root", children: [fenced, inline] };

    remarkWikiLinks()(tree);

    expect(tree.children).toEqual([
      { type: "code", value: "[[Fenced wiki]]" },
      { type: "inlineCode", value: "[[Inline wiki]]" },
    ]);
  });

  it("does not rewrite wiki syntax inside a markdown link label", () => {
    const label: MdNode = { type: "text", value: "[[Nested]]" };
    const link: MdNode = { type: "link", url: "https://example.com", children: [label] };
    const nodes = transform([link]);

    expect(nodes[0]).toBe(link);
    expect(link.children?.[0]).toBe(label);
  });

  it("keeps unparseable wiki syntax as text", () => {
    const nodes = transform([{ type: "text", value: "[[#heading]] and [[|alias]]" }]);

    expect(nodes).toHaveLength(1);
    expect(nodes[0]?.value).toBe("[[#heading]] and [[|alias]]");
  });
});
