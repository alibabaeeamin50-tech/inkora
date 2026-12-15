
import { nanoid } from "nanoid";

import type {
  DocumentElement,
  LineElement,
  Point,
  ShapeElement,
  StrokeElement
} from "../../documents/models/element.types";

import type {
  InkPoint,
  EraserMode
} from "../models/ink.types";

type Point2D = Pick<InkPoint, "x" | "y">;

function distance(
  a: Point2D,
  b: Point2D
): number {
  return Math.hypot(
    a.x - b.x,
    a.y - b.y
  );
}

function pointToSegmentDistance(
  point: Point2D,
  start: Point2D,
  end: Point2D
): number {
  const dx = end.x - start.x;
  const dy = end.y - start.y;

  if (dx === 0 && dy === 0) {
    return distance(point, start);
  }

  const projection = Math.max(
    0,
    Math.min(
      1,
      (
        (point.x - start.x) * dx +
        (point.y - start.y) * dy
      ) / (dx * dx + dy * dy)
    )
  );

  const nearest = {
    x: start.x + projection * dx,
    y: start.y + projection * dy
  };

  return Math.hypot(
    point.x - nearest.x,
    point.y - nearest.y
  );
}

function orientation(
  a: Point2D,
  b: Point2D,
  c: Point2D
): number {
  return (
    (b.y - a.y) * (c.x - b.x) -
    (b.x - a.x) * (c.y - b.y)
  );
}

function segmentsIntersect(
  a: Point2D,
  b: Point2D,
  c: Point2D,
  d: Point2D
): boolean {
  const o1 = orientation(a, b, c);
  const o2 = orientation(a, b, d);
  const o3 = orientation(c, d, a);
  const o4 = orientation(c, d, b);

  return (
    ((o1 > 0 && o2 < 0) ||
      (o1 < 0 && o2 > 0)) &&
    ((o3 > 0 && o4 < 0) ||
      (o3 < 0 && o4 > 0))
  );
}

function segmentDistance(
  a: Point2D,
  b: Point2D,
  c: Point2D,
  d: Point2D
): number {
  if (segmentsIntersect(a, b, c, d)) {
    return 0;
  }

  return Math.min(
    pointToSegmentDistance(a, c, d),
    pointToSegmentDistance(b, c, d),
    pointToSegmentDistance(c, a, b),
    pointToSegmentDistance(d, a, b)
  );
}

function pointToPathDistance(
  point: Point2D,
  path: Point2D[]
): number {
  if (path.length === 0) {
    return Infinity;
  }

  if (path.length === 1) {
    return distance(point, path[0]);
  }

  let minimum = Infinity;

  for (let index = 0; index < path.length - 1; index++) {
    minimum = Math.min(
      minimum,
      pointToSegmentDistance(
        point,
        path[index],
        path[index + 1]
      )
    );
  }

  return minimum;
}

function segmentToPathDistance(
  start: Point2D,
  end: Point2D,
  path: Point2D[]
): number {
  if (path.length === 0) {
    return Infinity;
  }

  if (path.length === 1) {
    return pointToSegmentDistance(
      path[0],
      start,
      end
    );
  }

  let minimum = Infinity;

  for (let index = 0; index < path.length - 1; index++) {
    minimum = Math.min(
      minimum,
      segmentDistance(
        start,
        end,
        path[index],
        path[index + 1]
      )
    );
  }

  return minimum;
}

function strokeTouchesEraser(
  stroke: StrokeElement,
  path: InkPoint[],
  radius: number
): boolean {
  const threshold =
    radius + stroke.style.width / 2;

  const points = stroke.points;

  if (
    points.some(
      (point) =>
        pointToPathDistance(point, path) <= threshold
    )
  ) {
    return true;
  }

  for (let index = 0; index < points.length - 1; index++) {
    if (
      segmentToPathDistance(
        points[index],
        points[index + 1],
        path
      ) <= threshold
    ) {
      return true;
    }
  }

  return false;
}

function sampleCubic(
  start: Point,
  control1: Point,
  control2: Point,
  end: Point
): Point[] {
  const points: Point[] = [];
  const steps = 20;

  for (let index = 0; index <= steps; index++) {
    const t = index / steps;
    const inverse = 1 - t;
    points.push({
      x:
        inverse ** 3 * start.x +
        3 * inverse ** 2 * t * control1.x +
        3 * inverse * t ** 2 * control2.x +
        t ** 3 * end.x,
      y:
        inverse ** 3 * start.y +
        3 * inverse ** 2 * t * control1.y +
        3 * inverse * t ** 2 * control2.y +
        t ** 3 * end.y
    });
  }

  return points;
}

function sampleQuadratic(
  start: Point,
  control: Point,
  end: Point
): Point[] {
  const points: Point[] = [];
  const steps = 16;

  for (let index = 0; index <= steps; index++) {
    const t = index / steps;
    const inverse = 1 - t;
    points.push({
      x:
        inverse ** 2 * start.x +
        2 * inverse * t * control.x +
        t ** 2 * end.x,
      y:
        inverse ** 2 * start.y +
        2 * inverse * t * control.y +
        t ** 2 * end.y
    });
  }

  return points;
}

function getLocalShapeOutline(shape: ShapeElement): Point[] {
  const width = Math.max(1, shape.size.width);
  const height = Math.max(1, shape.size.height);

  if (shape.vertices && shape.vertices.length >= 3) {
    return [...shape.vertices, shape.vertices[0]];
  }

  if (shape.shapeKind === "ellipse" || shape.shapeKind === "circle") {
    return Array.from({ length: 65 }, (_, index) => {
      const angle = (index / 64) * Math.PI * 2;
      return {
        x: width / 2 + Math.cos(angle) * width / 2,
        y: height / 2 + Math.sin(angle) * height / 2
      };
    });
  }

  if (shape.shapeKind === "heart") {
    const first = sampleCubic(
      { x: width * 0.5, y: height * 0.27 },
      { x: width * 0.05, y: height * -0.02 },
      { x: width * -0.08, y: height * 0.57 },
      { x: width * 0.5, y: height * 0.96 }
    );
    const second = sampleCubic(
      first[first.length - 1],
      { x: width * 1.08, y: height * 0.57 },
      { x: width * 0.95, y: height * -0.02 },
      { x: width * 0.5, y: height * 0.27 }
    );
    return [...first, ...second.slice(1)];
  }

  if (shape.shapeKind === "cloud") {
    const curves: Array<[Point, Point, Point]> = [
      [{ x: width * 0.17, y: height * 0.77 }, { x: width * 0.02, y: height * 0.77 }, { x: width * 0.06, y: height * 0.57 }],
      [{ x: width * 0.06, y: height * 0.57 }, { x: width * 0.06, y: height * 0.38 }, { x: width * 0.28, y: height * 0.36 }],
      [{ x: width * 0.28, y: height * 0.36 }, { x: width * 0.30, y: height * 0.12 }, { x: width * 0.49, y: height * 0.27 }],
      [{ x: width * 0.49, y: height * 0.27 }, { x: width * 0.67, y: height * 0.08 }, { x: width * 0.73, y: height * 0.35 }],
      [{ x: width * 0.73, y: height * 0.35 }, { x: width * 0.96, y: height * 0.34 }, { x: width * 0.94, y: height * 0.57 }],
      [{ x: width * 0.94, y: height * 0.57 }, { x: width * 0.98, y: height * 0.79 }, { x: width * 0.78, y: height * 0.77 }]
    ];
    const points = curves.flatMap(([start, control, end]) =>
      sampleQuadratic(start, control, end).slice(0, -1)
    );
    points.push(points[0]);
    return points;
  }

  if (shape.shapeKind === "moon") {
    const first = sampleCubic(
      { x: width * 0.7, y: height * 0.08 },
      { x: width * 0.2, y: height * 0.08 },
      { x: width * 0.08, y: height * 0.82 },
      { x: width * 0.55, y: height * 0.93 }
    );
    const second = sampleCubic(
      first[first.length - 1],
      { x: width * 0.34, y: height * 0.72 },
      { x: width * 0.37, y: height * 0.36 },
      { x: width * 0.7, y: height * 0.08 }
    );
    return [...first, ...second.slice(1)];
  }

  const polygonByKind: Partial<Record<ShapeElement["shapeKind"], Point[]>> = {
    "speech-bubble": [
      { x: width * 0.1, y: height * 0.12 },
      { x: width * 0.9, y: height * 0.12 },
      { x: width * 0.9, y: height * 0.7 },
      { x: width * 0.57, y: height * 0.7 },
      { x: width * 0.34, y: height * 0.96 },
      { x: width * 0.38, y: height * 0.7 },
      { x: width * 0.1, y: height * 0.7 }
    ],
    lightning: [
      { x: width * 0.57, y: height * 0.02 },
      { x: width * 0.17, y: height * 0.56 },
      { x: width * 0.44, y: height * 0.56 },
      { x: width * 0.34, y: height * 0.98 },
      { x: width * 0.84, y: height * 0.34 },
      { x: width * 0.56, y: height * 0.34 }
    ]
  };
  const polygon = polygonByKind[shape.shapeKind];
  if (polygon) return [...polygon, polygon[0]];

  const corners = [
    { x: 0, y: 0 },
    { x: width, y: 0 },
    { x: width, y: height },
    { x: 0, y: height },
    { x: 0, y: 0 }
  ];
  return corners;
}

function getShapeOutline(shape: ShapeElement): Point[] {
  const centerX = shape.size.width / 2;
  const centerY = shape.size.height / 2;
  const radians = (shape.rotation * Math.PI) / 180;
  const cosine = Math.cos(radians);
  const sine = Math.sin(radians);

  return getLocalShapeOutline(shape).map((point) => ({
    x:
      shape.position.x +
      centerX +
      (point.x - centerX) * cosine -
      (point.y - centerY) * sine,
    y:
      shape.position.y +
      centerY +
      (point.x - centerX) * sine +
      (point.y - centerY) * cosine
  }));
}

function lineTouchesEraser(
  line: LineElement,
  path: InkPoint[],
  radius: number
): boolean {
  return segmentToPathDistance(line.start, line.end, path) <=
    radius + line.width / 2;
}

function shapeTouchesEraser(
  shape: ShapeElement,
  path: InkPoint[],
  radius: number
): boolean {
  const outline = getShapeOutline(shape);
  const threshold = radius + shape.strokeWidth / 2;

  for (let index = 0; index < outline.length - 1; index++) {
    if (
      segmentToPathDistance(
        outline[index],
        outline[index + 1],
        path
      ) <= threshold
    ) {
      return true;
    }
  }

  return false;
}

function splitStrokeAroundEraser(
  stroke: StrokeElement,
  path: InkPoint[],
  radius: number
): StrokeElement[] | null {
  const points = stroke.points;

  const threshold =
    radius + stroke.style.width / 2;

  const erased = points.map(
    (point) =>
      pointToPathDistance(point, path) <= threshold
  );

  // Catch crossings between sparsely sampled points.
  for (
    let index = 0;
    index < points.length - 1;
    index++
  ) {
    const segmentTouches =
      segmentToPathDistance(
        points[index],
        points[index + 1],
        path
      ) <= threshold;

    if (segmentTouches) {
      erased[index] = true;
      erased[index + 1] = true;
    }
  }

  if (!erased.some(Boolean)) {
    return null;
  }

  const segments: StrokeElement[] = [];

  let currentPoints: InkPoint[] = [];

  const pushSegment = () => {
    if (currentPoints.length === 0) return;

    segments.push({
      ...stroke,

      id: nanoid(),

      points: currentPoints,

      position: { ...stroke.position },

      size: { ...stroke.size }
    });

    currentPoints = [];
  };

  for (let index = 0; index < points.length; index++) {
    if (erased[index]) {
      pushSegment();
    } else {
      currentPoints.push(points[index]);
    }
  }

  pushSegment();

  return segments;
}

export function erasePageElements(
  elements: DocumentElement[],
  path: InkPoint[],
  radius: number,
  mode: EraserMode
): DocumentElement[] {
  if (path.length === 0 || elements.length === 0) {
    return elements;
  }

  const safeRadius = Math.max(
    2,
    Math.min(100, radius)
  );

  let changed = false;

  const result: DocumentElement[] = [];

  for (const element of elements) {
    if (element.type === "shape") {
      if (shapeTouchesEraser(element, path, safeRadius)) {
        changed = true;
      } else {
        result.push(element);
      }
      continue;
    }

    if (element.type === "line") {
      if (lineTouchesEraser(element, path, safeRadius)) {
        changed = true;
      } else {
        result.push(element);
      }
      continue;
    }

    if (element.type !== "stroke") {
      result.push(element);
      continue;
    }

    if (mode === "stroke") {
      if (
        strokeTouchesEraser(
          element,
          path,
          safeRadius
        )
      ) {
        changed = true;
        continue;
      }

      result.push(element);
      continue;
    }

    const remaining = splitStrokeAroundEraser(
      element,
      path,
      safeRadius
    );

    if (remaining === null) {
      result.push(element);
      continue;
    }

    changed = true;

    result.push(...remaining);
  }

  return changed ? result : elements;
}
