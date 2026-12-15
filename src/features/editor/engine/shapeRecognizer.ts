import { nanoid } from "nanoid";

import type {
  InkPoint,
  InkStyle
} from "../models/ink.types";

import type {
  ShapeElement,
  ShapeKind,
  LineElement,
  Point
} from "../../documents/models/element.types";

interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
  diagonal: number;
}

interface LineFit {
  start: Point;
  end: Point;
  rmsError: number;
  maxError: number;
  straightness: number;
}

interface PolygonFit {
  vertices: Point[];
  meanError: number;
  maxError: number;
  score: number;
}

interface ShapeTemplate {
  kind: ShapeKind;
  points: Point[];
  threshold: number;
  minAspect: number;
  maxAspect: number;
}

const MIN_SHAPE_SIZE = 20;
const MAX_INPUT_POINTS = 280;
const TEMPLATE_SAMPLE_COUNT = 64;

// --------------------------------------------------
// BASIC GEOMETRY
// --------------------------------------------------

function distance(a: Point, b: Point): number {
  return Math.hypot(
    b.x - a.x,
    b.y - a.y
  );
}

function clamp(
  value: number,
  min: number,
  max: number
): number {
  return Math.max(min, Math.min(max, value));
}

function sanitizePoints(
  input: InkPoint[]
): Point[] {
  const result: Point[] = [];

  for (const point of input) {
    if (
      !Number.isFinite(point.x) ||
      !Number.isFinite(point.y)
    ) {
      continue;
    }

    const current = {
      x: point.x,
      y: point.y
    };

    const previous = result[result.length - 1];

    if (
      !previous ||
      distance(previous, current) >= 1.2
    ) {
      result.push(current);
    }
  }

  if (result.length <= MAX_INPUT_POINTS) {
    return result;
  }

  const sampled: Point[] = [];
  const step =
    (result.length - 1) / (MAX_INPUT_POINTS - 1);

  for (let i = 0; i < MAX_INPUT_POINTS; i += 1) {
    sampled.push(
      result[Math.round(i * step)]
    );
  }

  return sampled;
}

function getBounds(points: Point[]): Bounds {
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);

  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const maxX = Math.max(...xs);
  const maxY = Math.max(...ys);

  const width = maxX - minX;
  const height = maxY - minY;

  return {
    minX,
    minY,
    maxX,
    maxY,
    width,
    height,
    diagonal: Math.hypot(width, height)
  };
}

function getPathLength(points: Point[]): number {
  let total = 0;

  for (let i = 1; i < points.length; i += 1) {
    total += distance(
      points[i - 1],
      points[i]
    );
  }

  return total;
}



function isClosedStroke(
  points: Point[],
  bounds: Bounds
): boolean {
  if (
    points.length < 8 ||
    bounds.diagonal < MIN_SHAPE_SIZE
  ) {
    return false;
  }

  const gap = distance(
    points[0],
    points[points.length - 1]
  );

  const pathLength = getPathLength(points);

  if (pathLength <= 0) {
    return false;
  }

  return (
    gap / bounds.diagonal <= 0.22 &&
    gap / pathLength <= 0.16
  );
}

// --------------------------------------------------
// CREATE SHAPE
// --------------------------------------------------

function createShape(
  kind: ShapeKind,
  bounds: Bounds,
  style: InkStyle,
  absoluteVertices?: Point[]
): ShapeElement {
  const vertices = absoluteVertices?.map((point) => ({
    x: point.x - bounds.minX,
    y: point.y - bounds.minY
  }));

  return {
    id: nanoid(),
    type: "shape",
    position: {
      x: bounds.minX,
      y: bounds.minY
    },
    size: {
      width: bounds.width,
      height: bounds.height
    },
    rotation: 0,
    zIndex: 0,
    shapeKind: kind,
    vertices,
    fill: "transparent",
    stroke: style.color,
    strokeWidth: style.width
  };
}

// --------------------------------------------------
// STRAIGHT LINE RECOGNITION
// --------------------------------------------------

function fitStraightLine(
  points: Point[]
): LineFit | null {
  if (points.length < 2) {
    return null;
  }

  const center = points.reduce(
    (sum, point) => ({
      x: sum.x + point.x / points.length,
      y: sum.y + point.y / points.length
    }),
    { x: 0, y: 0 }
  );

  let xx = 0;
  let yy = 0;
  let xy = 0;

  for (const point of points) {
    const dx = point.x - center.x;
    const dy = point.y - center.y;

    xx += dx * dx;
    yy += dy * dy;
    xy += dx * dy;
  }

  const angle =
    0.5 * Math.atan2(2 * xy, xx - yy);

  const axisX = Math.cos(angle);
  const axisY = Math.sin(angle);

  const projections = points.map((point) =>
    (point.x - center.x) * axisX +
    (point.y - center.y) * axisY
  );

  const minProjection = Math.min(...projections);
  const maxProjection = Math.max(...projections);

  const start = {
    x: center.x + minProjection * axisX,
    y: center.y + minProjection * axisY
  };

  const end = {
    x: center.x + maxProjection * axisX,
    y: center.y + maxProjection * axisY
  };

  const errors = points.map((point) => {
    const dx = point.x - center.x;
    const dy = point.y - center.y;

    const projection =
      dx * axisX + dy * axisY;

    const projectedX =
      center.x + projection * axisX;

    const projectedY =
      center.y + projection * axisY;

    return Math.hypot(
      point.x - projectedX,
      point.y - projectedY
    );
  });

  const rmsError = Math.sqrt(
    errors.reduce(
      (sum, error) => sum + error * error,
      0
    ) / errors.length
  );

  const maxError = Math.max(...errors);

  const firstLastDistance = distance(
    points[0],
    points[points.length - 1]
  );

  const pathLength = getPathLength(points);

  return {
    start,
    end,
    rmsError,
    maxError,
    straightness:
      pathLength > 0
        ? firstLastDistance / pathLength
        : 0
  };
}

function recognizeLine(
  points: Point[],
  style: InkStyle,
  bounds: Bounds
): LineElement | null {
  const fit = fitStraightLine(points);

  if (!fit || bounds.diagonal < MIN_SHAPE_SIZE) {
    return null;
  }

  const rmsLimit = Math.max(
    1.8,
    bounds.diagonal * 0.022
  );

  const maxLimit = Math.max(
    4,
    bounds.diagonal * 0.075
  );

  if (
    fit.rmsError > rmsLimit ||
    fit.maxError > maxLimit ||
    fit.straightness < 0.78
  ) {
    return null;
  }

  return {
    id: nanoid(),
    type: "line",
    position: {
      x: Math.min(fit.start.x, fit.end.x),
      y: Math.min(fit.start.y, fit.end.y)
    },
    size: {
      width: Math.max(
        1,
        Math.abs(fit.end.x - fit.start.x)
      ),
      height: Math.max(
        1,
        Math.abs(fit.end.y - fit.start.y)
      )
    },
    rotation: 0,
    zIndex: 0,
    start: fit.start,
    end: fit.end,
    color: style.color,
    width: style.width,
    lineStyle: "solid"
  };
}

// --------------------------------------------------
// CLOSED PATH RESAMPLING
// --------------------------------------------------

function resampleClosedPath(
  input: Point[],
  count: number
): Point[] {
  if (input.length < 3) {
    return input;
  }

  const points = [...input];

  if (
    distance(
      points[0],
      points[points.length - 1]
    ) < 0.01
  ) {
    points.pop();
  }

  const closed = [
    ...points,
    points[0]
  ];

  const lengths = [0];
  let total = 0;

  for (let i = 1; i < closed.length; i += 1) {
    total += distance(
      closed[i - 1],
      closed[i]
    );

    lengths.push(total);
  }

  if (total <= 0) {
    return [];
  }

  const result: Point[] = [];
  let segmentIndex = 0;

  for (let i = 0; i < count; i += 1) {
    const target = (total * i) / count;

    while (
      segmentIndex < lengths.length - 2 &&
      lengths[segmentIndex + 1] < target
    ) {
      segmentIndex += 1;
    }

    const segmentStart = lengths[segmentIndex];
    const segmentEnd = lengths[segmentIndex + 1];

    const segmentLength =
      segmentEnd - segmentStart;

    const ratio =
      segmentLength > 0
        ? (target - segmentStart) / segmentLength
        : 0;

    const a = closed[segmentIndex];
    const b = closed[segmentIndex + 1];

    result.push({
      x: a.x + (b.x - a.x) * ratio,
      y: a.y + (b.y - a.y) * ratio
    });
  }

  return result;
}

function normalizeContour(
  points: Point[],
  bounds: Bounds
): Point[] {
  if (bounds.width <= 0 || bounds.height <= 0) {
    return [];
  }

  return points.map((point) => ({
    x: (point.x - bounds.minX) / bounds.width,
    y: (point.y - bounds.minY) / bounds.height
  }));
}

// --------------------------------------------------
// TEMPLATE GENERATION
// --------------------------------------------------

function createHeartTemplate(): Point[] {
  const points: Point[] = [];

  for (let i = 0; i < TEMPLATE_SAMPLE_COUNT; i += 1) {
    const t =
      (i / TEMPLATE_SAMPLE_COUNT) *
      Math.PI * 2;

    const sin = Math.sin(t);
    const value =
      13 * Math.cos(t) -
      5 * Math.cos(2 * t) -
      2 * Math.cos(3 * t) -
      Math.cos(4 * t);

    points.push({
      x: 0.5 + (16 * sin * sin * sin) / 32,
      y: (5 - value) / 22
    });
  }

  return points;
}

const TEMPLATE_DEFINITIONS: Array<{
  kind: ShapeKind;
  points: Point[];
  threshold: number;
  minAspect: number;
  maxAspect: number;
}> = [
  {
    kind: "heart",
    points: createHeartTemplate(),
    threshold: 0.105,
    minAspect: 0.55,
    maxAspect: 1.5
  },
  {
    kind: "cloud",
    points: [
      { x: 0.17, y: 0.77 },
      { x: 0.06, y: 0.57 },
      { x: 0.28, y: 0.36 },
      { x: 0.49, y: 0.27 },
      { x: 0.73, y: 0.35 },
      { x: 0.94, y: 0.57 },
      { x: 0.78, y: 0.77 }
    ],
    threshold: 0.12,
    minAspect: 0.8,
    maxAspect: 1.8
  },
  {
    kind: "speech-bubble",
    points: [
      { x: 0.1, y: 0.12 },
      { x: 0.9, y: 0.12 },
      { x: 0.9, y: 0.7 },
      { x: 0.57, y: 0.7 },
      { x: 0.34, y: 0.96 },
      { x: 0.38, y: 0.7 },
      { x: 0.1, y: 0.7 }
    ],
    threshold: 0.09,
    minAspect: 0.85,
    maxAspect: 2
  },
  {
    kind: "moon",
    points: [
      { x: 0.7, y: 0.08 },
      { x: 0.48, y: 0.1 },
      { x: 0.3, y: 0.28 },
      { x: 0.24, y: 0.5 },
      { x: 0.36, y: 0.76 },
      { x: 0.55, y: 0.93 },
      { x: 0.77, y: 0.88 },
      { x: 0.62, y: 0.72 },
      { x: 0.49, y: 0.53 },
      { x: 0.51, y: 0.31 }
    ],
    threshold: 0.115,
    minAspect: 0.5,
    maxAspect: 1.4
  },
  {
    kind: "lightning",
    points: [
      { x: 0.57, y: 0.02 },
      { x: 0.17, y: 0.56 },
      { x: 0.44, y: 0.56 },
      { x: 0.34, y: 0.98 },
      { x: 0.84, y: 0.34 },
      { x: 0.56, y: 0.34 }
    ],
    threshold: 0.09,
    minAspect: 0.35,
    maxAspect: 1.2
  }
];

function prepareTemplate(
  definition: typeof TEMPLATE_DEFINITIONS[number]
): ShapeTemplate {
  return {
    ...definition,
    points: resampleClosedPath(
      definition.points,
      TEMPLATE_SAMPLE_COUNT
    )
  };
}

const SHAPE_TEMPLATES: ShapeTemplate[] =
  TEMPLATE_DEFINITIONS.map(prepareTemplate);

// --------------------------------------------------
// TEMPLATE MATCHING
// --------------------------------------------------

function compareContours(
  candidate: Point[],
  template: Point[]
): number {
  if (
    candidate.length !== template.length ||
    candidate.length === 0
  ) {
    return Infinity;
  }

  const count = candidate.length;
  let best = Infinity;

  for (const reverse of [false, true]) {
    for (let shift = 0; shift < count; shift += 1) {
      let total = 0;

      for (let i = 0; i < count; i += 1) {
        const templateIndex = reverse
          ? (shift - i + count * 2) % count
          : (shift + i) % count;

        total += distance(
          candidate[i],
          template[templateIndex]
        );
      }

      best = Math.min(best, total / count);
    }
  }

  return best;
}

function recognizeTemplate(
  points: Point[],
  bounds: Bounds
): ShapeKind | null {
  const aspect =
    bounds.width / Math.max(1, bounds.height);

  const normalized = normalizeContour(
    resampleClosedPath(
      points,
      TEMPLATE_SAMPLE_COUNT
    ),
    bounds
  );

  if (normalized.length !== TEMPLATE_SAMPLE_COUNT) {
    return null;
  }

  let bestKind: ShapeKind | null = null;
  let bestScore = Infinity;

  for (const template of SHAPE_TEMPLATES) {
    if (
      aspect < template.minAspect ||
      aspect > template.maxAspect
    ) {
      continue;
    }

    const score = compareContours(
      normalized,
      template.points
    );

    if (
      score <= template.threshold &&
      score < bestScore
    ) {
      bestScore = score;
      bestKind = template.kind;
    }
  }

  return bestKind;
}

// --------------------------------------------------
// ELLIPSE AND CIRCLE
// --------------------------------------------------

function recognizeEllipse(
  points: Point[],
  style: InkStyle,
  bounds: Bounds
): ShapeElement | null {
  if (
    bounds.width < MIN_SHAPE_SIZE ||
    bounds.height < MIN_SHAPE_SIZE
  ) {
    return null;
  }

  const centerX =
    (bounds.minX + bounds.maxX) / 2;

  const centerY =
    (bounds.minY + bounds.maxY) / 2;

  const radiusX = bounds.width / 2;
  const radiusY = bounds.height / 2;

  const radii = points.map((point) => {
    const dx = (point.x - centerX) / radiusX;
    const dy = (point.y - centerY) / radiusY;

    return Math.sqrt(dx * dx + dy * dy);
  });

  const average =
    radii.reduce((sum, value) => sum + value, 0) /
    radii.length;

  const deviations = radii.map((value) =>
    Math.abs(value - average)
  );

  const meanDeviation =
    deviations.reduce((sum, value) => sum + value, 0) /
    deviations.length;

  const maxDeviation = Math.max(...deviations);

  if (
    meanDeviation > 0.145 ||
    maxDeviation > 0.38 ||
    average < 0.78 ||
    average > 1.18
  ) {
    return null;
  }

  const aspectDifference =
    Math.abs(bounds.width - bounds.height) /
    Math.max(bounds.width, bounds.height);

  return createShape(
    aspectDifference <= 0.15
      ? "circle"
      : "ellipse",
    bounds,
    style
  );
}

// --------------------------------------------------
// POLYGON SIMPLIFICATION
// --------------------------------------------------

function simplifyPath(
  points: Point[],
  tolerance: number
): Point[] {
  if (points.length <= 2) {
    return points;
  }

  const first = points[0];
  const last = points[points.length - 1];

  const dx = last.x - first.x;
  const dy = last.y - first.y;

  const lineLengthSquared =
    dx * dx + dy * dy;

  let maximumDistance = 0;
  let maximumIndex = 0;

  for (let i = 1; i < points.length - 1; i += 1) {
    const point = points[i];

    let projection = 0;

    if (lineLengthSquared > 0) {
      projection =
        ((point.x - first.x) * dx +
          (point.y - first.y) * dy) /
        lineLengthSquared;
    }

    projection = clamp(projection, 0, 1);

    const projected = {
      x: first.x + projection * dx,
      y: first.y + projection * dy
    };

    const currentDistance =
      distance(point, projected);

    if (currentDistance > maximumDistance) {
      maximumDistance = currentDistance;
      maximumIndex = i;
    }
  }

  if (maximumDistance <= tolerance) {
    return [first, last];
  }

  const left = simplifyPath(
    points.slice(0, maximumIndex + 1),
    tolerance
  );

  const right = simplifyPath(
    points.slice(maximumIndex),
    tolerance
  );

  return [
    ...left.slice(0, -1),
    ...right
  ];
}

function circularSlice(
  points: Point[],
  startIndex: number,
  endIndex: number
): Point[] {
  const result: Point[] = [];
  let index = startIndex;

  while (true) {
    result.push(points[index]);

    if (index === endIndex) {
      break;
    }

    index = (index + 1) % points.length;
  }

  return result;
}

function cleanVertices(
  points: Point[],
  minimumDistance: number
): Point[] {
  const result: Point[] = [];

  for (const point of points) {
    const previous = result[result.length - 1];

    if (
      !previous ||
      distance(previous, point) >= minimumDistance
    ) {
      result.push(point);
    }
  }

  if (
    result.length > 2 &&
    distance(result[0], result[result.length - 1]) <
      minimumDistance
  ) {
    result.pop();
  }

  return result;
}

function simplifyClosedPath(
  input: Point[],
  tolerance: number,
  bounds: Bounds
): Point[] {
  const points = cleanVertices(
    input,
    Math.max(1, bounds.diagonal * 0.008)
  );

  if (points.length < 4) {
    return points;
  }

  let firstIndex = 0;
  let secondIndex = 1;
  let maxDistance = 0;

  for (let i = 0; i < points.length; i += 1) {
    for (let j = i + 1; j < points.length; j += 1) {
      const currentDistance = distance(
        points[i],
        points[j]
      );

      if (currentDistance > maxDistance) {
        maxDistance = currentDistance;
        firstIndex = i;
        secondIndex = j;
      }
    }
  }

  const firstHalf = circularSlice(
    points,
    firstIndex,
    secondIndex
  );

  const secondHalf = circularSlice(
    points,
    secondIndex,
    firstIndex
  );

  const a = simplifyPath(firstHalf, tolerance);
  const b = simplifyPath(secondHalf, tolerance);

  return cleanVertices(
    [
      ...a.slice(0, -1),
      ...b.slice(0, -1)
    ],
    Math.max(1.5, bounds.diagonal * 0.025)
  );
}

// --------------------------------------------------
// POLYGON FIT ERROR
// --------------------------------------------------

function distanceToSegment(
  point: Point,
  a: Point,
  b: Point
): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;

  const lengthSquared =
    dx * dx + dy * dy;

  if (lengthSquared === 0) {
    return distance(point, a);
  }

  const projection = clamp(
    (
      (point.x - a.x) * dx +
      (point.y - a.y) * dy
    ) / lengthSquared,
    0,
    1
  );

  return distance(point, {
    x: a.x + projection * dx,
    y: a.y + projection * dy
  });
}

function getPolygonFit(
  original: Point[],
  vertices: Point[],
  diagonal: number
): PolygonFit {
  const errors = original.map((point) => {
    let best = Infinity;

    for (let i = 0; i < vertices.length; i += 1) {
      const a = vertices[i];
      const b = vertices[(i + 1) % vertices.length];

      best = Math.min(
        best,
        distanceToSegment(point, a, b)
      );
    }

    return best;
  });

  const meanError =
    errors.reduce((sum, value) => sum + value, 0) /
    errors.length;

  const maxError = Math.max(...errors);

  return {
    vertices,
    meanError,
    maxError,
    score:
      meanError / diagonal +
      (maxError / diagonal) * 0.22 +
      vertices.length * 0.002
  };
}

function findBestPolygon(
  points: Point[],
  bounds: Bounds
): PolygonFit | null {
  const tolerances = [
    0.018,
    0.024,
    0.03,
    0.038,
    0.048,
    0.06,
    0.075
  ];

  let best: PolygonFit | null = null;

  for (const factor of tolerances) {
    const vertices = simplifyClosedPath(
      points,
      Math.max(1.5, bounds.diagonal * factor),
      bounds
    );

    if (
      vertices.length < 3 ||
      vertices.length > 12
    ) {
      continue;
    }

    const fit = getPolygonFit(
      points,
      vertices,
      bounds.diagonal
    );

    if (
      fit.meanError / bounds.diagonal > 0.055 ||
      fit.maxError / bounds.diagonal > 0.17
    ) {
      continue;
    }

    if (!best || fit.score < best.score) {
      best = fit;
    }
  }

  return best;
}

// --------------------------------------------------
// POLYGON CLASSIFICATION
// --------------------------------------------------

function getSideLengths(
  vertices: Point[]
): number[] {
  return vertices.map((point, index) =>
    distance(
      point,
      vertices[(index + 1) % vertices.length]
    )
  );
}

function getCornerCosine(
  previous: Point,
  current: Point,
  next: Point
): number {
  const a = {
    x: previous.x - current.x,
    y: previous.y - current.y
  };

  const b = {
    x: next.x - current.x,
    y: next.y - current.y
  };

  const denominator =
    Math.hypot(a.x, a.y) *
    Math.hypot(b.x, b.y);

  if (denominator === 0) {
    return 1;
  }

  return (
    a.x * b.x + a.y * b.y
  ) / denominator;
}

function areParallel(
  a: Point,
  b: Point,
  c: Point,
  d: Point
): boolean {
  const ab = {
    x: b.x - a.x,
    y: b.y - a.y
  };

  const cd = {
    x: d.x - c.x,
    y: d.y - c.y
  };

  const denominator =
    Math.hypot(ab.x, ab.y) *
    Math.hypot(cd.x, cd.y);

  if (denominator === 0) {
    return false;
  }

  const cross =
    ab.x * cd.y - ab.y * cd.x;

  return (
    Math.abs(cross) / denominator <=
    Math.sin((17 * Math.PI) / 180)
  );
}

function sidesApproximatelyEqual(
  sides: number[],
  tolerance = 0.18
): boolean {
  const min = Math.min(...sides);
  const max = Math.max(...sides);

  return max > 0 && (max - min) / max <= tolerance;
}

function isStarPolygon(
  vertices: Point[]
): boolean {
  if (
    vertices.length !== 10 &&
    vertices.length !== 12
  ) {
    return false;
  }

  const center = vertices.reduce(
    (sum, point) => ({
      x: sum.x + point.x / vertices.length,
      y: sum.y + point.y / vertices.length
    }),
    { x: 0, y: 0 }
  );

  const radii = vertices.map((point) =>
    distance(point, center)
  );

  const evenRadii = radii.filter(
    (_, index) => index % 2 === 0
  );

  const oddRadii = radii.filter(
    (_, index) => index % 2 === 1
  );

  const evenAverage =
    evenRadii.reduce((sum, value) => sum + value, 0) /
    evenRadii.length;

  const oddAverage =
    oddRadii.reduce((sum, value) => sum + value, 0) /
    oddRadii.length;

  const ratio =
    Math.max(evenAverage, oddAverage) /
    Math.max(1, Math.min(evenAverage, oddAverage));

  return ratio >= 1.28;
}

function classifyTriangle(
  vertices: Point[]
): ShapeKind {
  const sides = getSideLengths(vertices);

  const minimum = Math.min(...sides);
  const maximum = Math.max(...sides);

  if (
    maximum > 0 &&
    (maximum - minimum) / maximum <= 0.15
  ) {
    return "triangle-equilateral";
  }

  const cosines = vertices.map((point, index) =>
    getCornerCosine(
      vertices[(index + 2) % 3],
      point,
      vertices[(index + 1) % 3]
    )
  );

  if (cosines.some((value) => Math.abs(value) <= 0.26)) {
    return "triangle-right";
  }

  for (let i = 0; i < sides.length; i += 1) {
    for (let j = i + 1; j < sides.length; j += 1) {
      const larger = Math.max(sides[i], sides[j]);

      if (
        larger > 0 &&
        Math.abs(sides[i] - sides[j]) / larger <= 0.17
      ) {
        return "triangle-isosceles";
      }
    }
  }

  return "triangle-scalene";
}

function classifyQuadrilateral(
  vertices: Point[]
): ShapeKind {
  const sides = getSideLengths(vertices);

  const corners = vertices.map((point, index) =>
    Math.abs(
      getCornerCosine(
        vertices[(index + 3) % 4],
        point,
        vertices[(index + 1) % 4]
      )
    )
  );

  const allRightAngles = corners.every(
    (value) => value <= 0.28
  );

  const allSidesEqual =
    sidesApproximatelyEqual(sides, 0.18);

  const oppositeFirst = areParallel(
    vertices[0],
    vertices[1],
    vertices[2],
    vertices[3]
  );

  const oppositeSecond = areParallel(
    vertices[1],
    vertices[2],
    vertices[3],
    vertices[0]
  );

  if (allRightAngles && allSidesEqual) {
    return "square";
  }

  if (allRightAngles && oppositeFirst && oppositeSecond) {
    return "rectangle";
  }

  if (!allRightAngles && allSidesEqual) {
    return "rhombus";
  }

  if (oppositeFirst && oppositeSecond) {
    return "parallelogram";
  }

  if (oppositeFirst || oppositeSecond) {
    return "trapezoid";
  }

  const firstPair =
    Math.abs(sides[0] - sides[1]) /
    Math.max(sides[0], sides[1]);

  const secondPair =
    Math.abs(sides[2] - sides[3]) /
    Math.max(sides[2], sides[3]);

  const thirdPair =
    Math.abs(sides[1] - sides[2]) /
    Math.max(sides[1], sides[2]);

  const fourthPair =
    Math.abs(sides[3] - sides[0]) /
    Math.max(sides[3], sides[0]);

  if (
    (firstPair <= 0.17 && secondPair <= 0.17) ||
    (thirdPair <= 0.17 && fourthPair <= 0.17)
  ) {
    return "kite";
  }

  return "quadrilateral";
}

function classifyPolygon(
  vertices: Point[]
): ShapeKind | null {
  if (vertices.length === 3) {
    return classifyTriangle(vertices);
  }

  if (vertices.length === 4) {
    return classifyQuadrilateral(vertices);
  }

  if (vertices.length === 5) return "pentagon";
  if (vertices.length === 6) return "hexagon";
  if (vertices.length === 7) return "heptagon";
  if (vertices.length === 8) return "octagon";

  return null;
}

// --------------------------------------------------
// MAIN RECOGNIZER
// --------------------------------------------------

function recognizeClosedShape(
  points: Point[],
  style: InkStyle,
  bounds: Bounds
): ShapeElement | null {
  // 1. Organic and symbolic shapes
  const templateKind = recognizeTemplate(
    points,
    bounds
  );

  if (templateKind) {
    return createShape(
      templateKind,
      bounds,
      style
    );
  }

  // 2. Circle / ellipse
  const ellipse = recognizeEllipse(
    points,
    style,
    bounds
  );

  if (ellipse) {
    return ellipse;
  }

  // 3. Polygon
  const polygon = findBestPolygon(
    points,
    bounds
  );

  if (!polygon) {
    return null;
  }

  // 4. Star
  if (isStarPolygon(polygon.vertices)) {
    return createShape(
      "star",
      bounds,
      style,
      polygon.vertices
    );
  }

  // 5. Triangle / quadrilateral / regular polygon
  const kind = classifyPolygon(
    polygon.vertices
  );

  if (!kind) {
    return null;
  }

  return createShape(
    kind,
    bounds,
    style,
    polygon.vertices
  );
}

export function recognizeStroke(
  inputPoints: InkPoint[],
  style: InkStyle
): ShapeElement | LineElement | null {
  const points = sanitizePoints(inputPoints);

  if (points.length < 2) {
    return null;
  }

  const bounds = getBounds(points);

  if (bounds.diagonal < MIN_SHAPE_SIZE) {
    return null;
  }

  if (!isClosedStroke(points, bounds)) {
    return recognizeLine(
      points,
      style,
      bounds
    );
  }

  return recognizeClosedShape(
    points,
    style,
    bounds
  );
}