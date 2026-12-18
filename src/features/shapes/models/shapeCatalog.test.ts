import { describe, expect, it } from "vitest";

import {
  SHAPE_CATALOG,
  SHAPE_COLORS,
  SHAPE_DESIGNS,
  getShapeVertices
} from "./shapeCatalog";

describe("shape catalog", () => {
  it("offers 100 unique shapes, colors, and designs", () => {
    expect(SHAPE_CATALOG).toHaveLength(100);
    expect(new Set(SHAPE_CATALOG.map((shape) => shape.id)).size).toBe(100);
    expect(SHAPE_COLORS).toHaveLength(100);
    expect(new Set(SHAPE_COLORS.map((color) => color.id)).size).toBe(100);
    expect(SHAPE_DESIGNS).toHaveLength(20);
    expect(new Set(SHAPE_DESIGNS.map((design) => design.id)).size).toBe(20);
  });

  it("creates renderable geometry for every polygonal shape choice", () => {
    const nativeShapes = new Set([
      "rectangle",
      "square",
      "ellipse",
      "circle",
      "heart",
      "cloud",
      "speech-bubble",
      "moon",
      "lightning"
    ]);

    for (const shape of SHAPE_CATALOG) {
      if (nativeShapes.has(shape.id)) continue;
      const vertices = getShapeVertices(shape.id, 220, 180);
      if (!vertices) throw new Error(`Missing geometry for ${shape.id}`);
      expect(vertices.length, shape.id).toBeGreaterThanOrEqual(3);
    }
  });
});
