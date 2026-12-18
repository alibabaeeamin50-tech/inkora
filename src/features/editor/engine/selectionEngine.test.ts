import { describe, expect, it } from "vitest";

import type {
  ShapeElement,
  StrokeElement
} from "../../documents/models/element.types";

import {
  duplicateElements,
  findElementsInsideBounds,
  getBoundsForElements,
  resizeElementToBounds
} from "./selectionEngine";

describe("resizeElementToBounds", () => {
  it("scales shape dimensions and local vertices", () => {
    const shape: ShapeElement = {
      id: "shape",
      type: "shape",
      position: { x: 10, y: 20 },
      size: { width: 100, height: 50 },
      rotation: 0,
      zIndex: 1,
      shapeKind: "rectangle",
      vertices: [
        { x: 0, y: 0 },
        { x: 100, y: 50 }
      ],
      fill: "transparent",
      stroke: "#000000",
      strokeWidth: 2
    };

    const resized = resizeElementToBounds(shape, {
      x: 10,
      y: 20,
      width: 200,
      height: 100
    });

    expect(resized.type).toBe("shape");

    if (resized.type !== "shape") {
      throw new Error("Expected a shape element");
    }

    expect(resized.size).toEqual({
      width: 200,
      height: 100
    });
    expect(resized.vertices).toEqual([
      { x: 0, y: 0 },
      { x: 200, y: 100 }
    ]);
    expect(resized.strokeWidth).toBe(4);
  });
});

describe("rectangular selection", () => {
  it("selects visible elements fully enclosed by the selection area", () => {
    const enclosed: ShapeElement = {
      id: "inside",
      type: "shape",
      position: { x: 20, y: 30 },
      size: { width: 25, height: 20 },
      rotation: 0,
      zIndex: 1,
      shapeKind: "rectangle",
      fill: "transparent",
      stroke: "#000000",
      strokeWidth: 2
    };
    const outside = { ...enclosed, id: "outside", position: { x: 90, y: 90 } };
    const hidden = { ...enclosed, id: "hidden", hidden: true };

    expect(
      findElementsInsideBounds(
        [enclosed, outside, hidden],
        { x: 0, y: 0, width: 100, height: 100 }
      ).map(
        (element) => element.id
      )
    ).toEqual(["inside"]);
  });

  it("selects complete strokes and ignores strokes crossing the selection edge", () => {
    const stroke: StrokeElement = {
      id: "stroke",
      type: "stroke",
      position: { x: 0, y: 0 },
      size: { width: 30, height: 25 },
      rotation: 0,
      zIndex: 1,
      points: [
        { x: 10, y: 10, pressure: 0.5, time: 0 },
        { x: 30, y: 35, pressure: 0.5, time: 1 }
      ],
      style: {
        color: "#000000",
        width: 2,
        opacity: 1,
        smoothing: 0.5,
        thinning: 0.5,
        tool: "ballpoint"
      }
    };
    const partlyOutside = {
      ...stroke,
      id: "partial",
      points: [
        ...stroke.points,
        { x: 120, y: 40, pressure: 0.5, time: 2 }
      ]
    };

    expect(
      findElementsInsideBounds(
        [stroke, partlyOutside],
        { x: 0, y: 0, width: 100, height: 100 }
      ).map(
        (element) => element.id
      )
    ).toEqual(["stroke"]);
    expect(getBoundsForElements([stroke])).toEqual({
      x: 6,
      y: 6,
      width: 28,
      height: 33
    });
  });

  describe("duplicateElements", () => {
    it("copies a diagram with fresh linked node and edge IDs", () => {
      const diagram = {
        id: "diagram",
        type: "diagram" as const,
        position: { x: 30, y: 45 },
        size: { width: 200, height: 150 },
        rotation: 0,
        zIndex: 2,
        nodes: [
          { id: "root", label: "Root", position: { x: 10, y: 10 } },
          { id: "child", label: "Child", position: { x: 30, y: 50 } }
        ],
        edges: [
          { id: "edge", source: "root", target: "child" }
        ]
      };

      const [copy] = duplicateElements(
        [diagram],
        [diagram],
        20
      );

      expect(copy.id).not.toBe(diagram.id);
      expect(copy.position).toEqual({ x: 50, y: 65 });
      expect(copy.zIndex).toBe(3);

      if (copy.type !== "diagram") {
        throw new Error("Expected a diagram copy");
      }

      expect(copy.nodes.map((node) => node.id)).not.toContain("root");
      expect(copy.edges[0].source).toBe(copy.nodes[0].id);
      expect(copy.edges[0].target).toBe(copy.nodes[1].id);
    });
  });
});
