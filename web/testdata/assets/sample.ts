interface GraphNode {
  id: string;
  title: string;
  tags: string[];
}

export function neuronLabel(node: GraphNode): string {
  return `${node.title} [${node.tags.join(", ")}]`;
}

const demo: GraphNode = { id: "Inbox.md", title: "Inbox", tags: ["demo"] };
console.log(neuronLabel(demo));
