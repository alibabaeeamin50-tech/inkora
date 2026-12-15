import { describe, expect, it } from "vitest";

import type {
  ShapeElement,
  StrokeElement
} from "../../documents/models/element.types";

import {
  findElementsInsidePolygon,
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

describe("lasso selection", () => {
  const polygon = [
    { x: 0, y: 0, pressure: 0.5, time: 0 },
    { x: 100, y: 0, pressure: 0.5, time: 1 },
    { x: 100, y: 100, pressure: 0.5, time: 2 },
    { x: 0, y: 100, pressure: 0.5, time: 3 }
  ];

  it("selects visible elements fully enclosed by the lasso", () => {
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
      findElementsInsidePolygon([enclosed, outside, hidden], polygon).map(
        (element) => element.id
      )
    ).toEqual(["inside"]);
  });

  it("selects complete strokes and calculates the group bounds", () => {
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
      findElementsInsidePolygon([stroke, partlyOutside], polygon).map(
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
});
