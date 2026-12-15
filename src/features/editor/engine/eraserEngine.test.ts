import { describe, expect, it } from "vitest";

import type {
  InkPoint
} from "../models/ink.types";
import type {
  LineElement,
  ShapeElement
} from "../../documents/models/element.types";
import { erasePageElements } from "./eraserEngine";

function eraserPoint(x: number, y: number): InkPoint {
  return { x, y, pressure: 0.5, time: 0 };
}

const ellipse: ShapeElement = {
  id: "recognized-ellipse",
  type: "shape",
  shapeKind: "ellipse",
  position: { x: 10, y: 10 },
  size: { width: 100, height: 50 },
  rotation: 0,
  zIndex: 1,
  fill: "transparent",
  stroke: "#222",
  strokeWidth: 2
};

describe("erasePageElements", () => {
  it.each(["stroke", "area"] as const)(
    "removes a recognized shape when the %s eraser touches its outline",
    (mode) => {
      const remaining = erasePageElements(
        [ellipse],
        [eraserPoint(0, 35), eraserPoint(20, 35)],
        2,
        mode
      );

      expect(remaining).toEqual([]);
    }
  );

  it("does not erase a transparent shape when the eraser only crosses its interior", () => {
    const remaining = erasePageElements(
      [ellipse],
      [eraserPoint(35, 35), eraserPoint(85, 35)],
      2,
      "stroke"
    );

    expect(remaining).toEqual([ellipse]);
  });

  it("removes a recognized line when the eraser crosses it", () => {
    const line: LineElement = {
      id: "recognized-line",
      type: "line",
      start: { x: 20, y: 20 },
      end: { x: 120, y: 20 },
      color: "#222",
      width: 2,
      lineStyle: "solid",
      position: { x: 20, y: 20 },
      size: { width: 100, height: 2 },
      rotation: 0,
      zIndex: 1
    };

    expect(
      erasePageElements(
        [line],
        [eraserPoint(70, 0), eraserPoint(70, 40)],
        2,
        "stroke"
      )
    ).toEqual([]);
  });

  it("uses recognized polygon vertices when testing shape contact", () => {
    const polygon: ShapeElement = {
      ...ellipse,
      id: "recognized-polygon",
      shapeKind: "triangle",
      vertices: [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 50, y: 60 }
      ]
    };

    expect(
      erasePageElements(
        [polygon],
        [eraserPoint(60, 0), eraserPoint(60, 20)],
        2,
        "stroke"
      )
    ).toEqual([]);
  });
});
