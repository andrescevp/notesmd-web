import { Children, type ComponentProps, isValidElement, type ReactNode } from "react";

import { MermaidDiagram } from "./MermaidDiagram";

type PreProps = ComponentProps<"pre"> & { node?: unknown };

function plainText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(plainText).join("");
  }
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return plainText(node.props.children);
  }
  return "";
}

function languageOf(children: ReactNode): string | undefined {
  const code = Children.toArray(children).find((child) =>
    isValidElement<{ className?: string }>(child),
  );
  if (!isValidElement<{ className?: string }>(code)) {
    return undefined;
  }
  const className = code.props.className;
  const match = typeof className === "string" ? /(?:^|\s)language-([\w-]+)/.exec(className) : null;
  return match?.[1];
}

/** Keeps ordinary fences as `<pre><code>` and hands Mermaid fences to MermaidDiagram. */
export function MarkdownPre(props: PreProps) {
  const { children, node, ...rest } = props;
  void node;

  if (languageOf(children) === "mermaid") {
    return <MermaidDiagram code={plainText(children).replace(/\n$/, "")} />;
  }
  return <pre {...rest}>{children}</pre>;
}
