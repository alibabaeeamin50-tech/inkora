
import { getStroke } from "perfect-freehand";

import type {
  InkPoint,
  InkStyle
} from "../models/ink.types";

interface StrokeRenderOptions {
  preview?: boolean;
}

const MAX_PREVIEW_POINTS = 360;

export function getStrokePreviewPoints(points: InkPoint[]): InkPoint[] {
  if (points.length <= MAX_PREVIEW_POINTS) {
    return points;
  }

  const step = (points.length - 1) / (MAX_PREVIEW_POINTS - 1);
  return Array.from({ length: MAX_PREVIEW_POINTS }, (_, index) =>
    points[Math.round(index * step)]
  );
}

export function drawStroke(
  context: CanvasRenderingContext2D,
  points: InkPoint[],
  style: InkStyle,
  options: StrokeRenderOptions = {}
): void {
  if (points.length === 0) return;

  const renderPoints = options.preview
    ? getStrokePreviewPoints(points)
    : points;
  const normalizedPoints = renderPoints.map((point) => ({
    x: point.x,
    y: point.y,
    pressure: Math.max(
      0.05,
      Math.min(1, point.pressure)
    )
  }));

  const isPreview = options.preview ?? false;

  const streamline = isPreview
    ? 0.08
    : 0.12;

  const outline = getStroke(normalizedPoints, {
    size: style.width,

    thinning: style.thinning,

    smoothing: isPreview
      ? Math.max(0.35, style.smoothing * 0.8)
      : style.smoothing,

    streamline,

    simulatePressure: false,

    last: !isPreview
  });

  if (outline.length < 2) return;

  context.save();

  context.globalAlpha = style.opacity;

  context.fillStyle = style.color;

  if (style.tool === "neon-pen") {
    context.shadowColor = style.color;
    context.shadowBlur = 10;
  }

  context.beginPath();

  const first = outline[0];

  context.moveTo(
    first[0],
    first[1]
  );

  for (
    let index = 1;
    index < outline.length - 1;
    index++
  ) {
    const current = outline[index];
    const next = outline[index + 1];

    const middleX =
      (current[0] + next[0]) / 2;

    const middleY =
      (current[1] + next[1]) / 2;

    context.quadraticCurveTo(
      current[0],
      current[1],
      middleX,
      middleY
    );
  }

  const last = outline[outline.length - 1];

  context.lineTo(
    last[0],
    last[1]
  );

  context.closePath();

  context.fill();

  context.restore();
}
