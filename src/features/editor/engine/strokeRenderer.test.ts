import { getStroke } from "perfect-freehand";
import { describe, expect, it, vi } from "vitest";

import type { InkStyle } from "../models/ink.types";
import { drawStroke } from "./strokeRenderer";

vi.mock("perfect-freehand", () => ({
  getStroke: vi.fn(() => [
    [0, 0],
    [10, 0],
    [20, 10]
  ])
}));

describe("drawStroke", () => {
  it("uses the selected opacity and smoothing for the final stroke", () => {
    const context = {
      globalAlpha: 1,
      fillStyle: "",
      shadowColor: "",
      shadowBlur: 0,
      save: vi.fn(),
      restore: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      quadraticCurveTo: vi.fn(),
      lineTo: vi.fn(),
      closePath: vi.fn(),
      fill: vi.fn()
    } as unknown as CanvasRenderingContext2D;
    const style: InkStyle = {
      color: "#695CFA",
      width: 4,
      opacity: 0.35,
      smoothing: 0.8,
      thinning: 0.3,
      tool: "highlighter"
    };

    drawStroke(
      context,
      [
        { x: 0, y: 0, pressure: 0.5, time: 0 },
        { x: 20, y: 10, pressure: 0.7, time: 1 }
      ],
      style
    );

    expect(getStroke).toHaveBeenCalledWith(
      [
        { x: 0, y: 0, pressure: 0.5 },
        { x: 20, y: 10, pressure: 0.7 }
      ],
      expect.objectContaining({
        smoothing: 0.8,
        streamline: 0.12,
        last: true
      })
    );
    expect(context.globalAlpha).toBe(0.35);
    expect(context.fillStyle).toBe("#695CFA");
  });

  it("keeps live previews responsive while drawing", () => {
    const context = {
      globalAlpha: 1,
      fillStyle: "",
      shadowColor: "",
      shadowBlur: 0,
      save: vi.fn(),
      restore: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      quadraticCurveTo: vi.fn(),
      lineTo: vi.fn(),
      closePath: vi.fn(),
      fill: vi.fn()
    } as unknown as CanvasRenderingContext2D;

    drawStroke(
      context,
      [{ x: 0, y: 0, pressure: 0.5, time: 0 }],
      {
        color: "#695CFA",
        width: 4,
        opacity: 1,
        smoothing: 0.7,
        thinning: 0.4,
        tool: "ballpoint"
      },
      { preview: true }
    );

    expect(getStroke).toHaveBeenLastCalledWith(
      [{ x: 0, y: 0, pressure: 0.5 }],
      expect.objectContaining({
        streamline: 0.08,
        last: false
      })
    );
  });

  it("bounds live-preview work while preserving the stroke endpoints", () => {
    const context = {
      globalAlpha: 1,
      fillStyle: "",
      shadowColor: "",
      shadowBlur: 0,
      save: vi.fn(),
      restore: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      quadraticCurveTo: vi.fn(),
      lineTo: vi.fn(),
      closePath: vi.fn(),
      fill: vi.fn()
    } as unknown as CanvasRenderingContext2D;
    const points = Array.from({ length: 2000 }, (_, index) => ({
      x: index,
      y: Math.sin(index / 15) * 20,
      pressure: 0.5,
      time: index
    }));

    drawStroke(
      context,
      points,
      {
        color: "#695CFA",
        width: 4,
        opacity: 1,
        smoothing: 0.7,
        thinning: 0.4,
        tool: "ballpoint"
      },
      { preview: true }
    );

    const renderedPoints = vi.mocked(getStroke).mock.calls.at(-1)?.[0];
    expect(renderedPoints).toHaveLength(360);
    expect(renderedPoints?.[0]).toEqual({
      x: points[0].x,
      y: points[0].y,
      pressure: points[0].pressure
    });
    expect(renderedPoints?.at(-1)).toEqual({
      x: points.at(-1)?.x,
      y: points.at(-1)?.y,
      pressure: points.at(-1)?.pressure
    });
  });
});
