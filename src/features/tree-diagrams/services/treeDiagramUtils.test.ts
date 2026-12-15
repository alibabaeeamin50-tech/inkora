import { describe, expect, it } from "vitest";

import {
  addTreeChild,
  calculateTreeLayout,
  createTreeDiagram,
  fitTreeDiagram
} from "./treeDiagramUtils";

describe("treeDiagramUtils layout", () => {
  it("expands node bounds and diagram size to fit longer labels", () => {
    const diagram = createTreeDiagram("موضوع");
    const root = diagram.nodes[0];

    if (!root) {
      throw new Error("Expected a root node");
    }

    const expanded = addTreeChild(
      diagram,
      root.id,
      "برچسب کوتاه"
    );
    const child = expanded.nodes[1];

    if (!child) {
      throw new Error("Expected a child node");
    }

    const longLabel = "متن طولانی برای آزمون اندازه گره ".repeat(4);
    const diagramWithLongText = {
      ...expanded,
      nodes: expanded.nodes.map((node) =>
        node.id === child.id
          ? { ...node, label: longLabel }
          : node
      )
    };

    const layout = calculateTreeLayout(diagramWithLongText);
    const shortNode = layout.nodes.find(
      (node) => node.node.id === root.id
    );
    const longNode = layout.nodes.find(
      (node) => node.node.id === child.id
    );
    const fitted = fitTreeDiagram(diagramWithLongText);

    expect(shortNode?.width).toBe(170);
    expect(longNode?.width).toBeGreaterThan(170);
    expect(longNode?.height).toBeGreaterThan(64);
    expect(fitted.size.width).toBe(Math.ceil(layout.width));
    expect(fitted.size.height).toBe(Math.ceil(layout.height));
  });
});
