import type {
  DocumentElement,
  ElementBase,
  Point
} from "../../documents/models/element.types";
import type { RoadmapElement } from "../models/roadmap.types";

export interface RoadmapGeometry {
  start: Point;
  end: Point;
  control1: Point;
  control2: Point;
  bounds: { x: number; y: number; width: number; height: number };
}

function getTargetBounds(element: DocumentElement): {
  x: number;
  y: number;
  width: number;
  height: number;
} {
  if (element.type === "stroke" && element.points.length > 0) {
    const xs = element.points.map((point) => point.x);
    const ys = element.points.map((point) => point.y);
    return {
      x: Math.min(...xs),
      y: Math.min(...ys),
      width: Math.max(2, Math.max(...xs) - Math.min(...xs)),
      height: Math.max(2, Math.max(...ys) - Math.min(...ys))
    };
  }
  if (element.type === "line") {
    return {
      x: Math.min(element.start.x, element.end.x),
      y: Math.min(element.start.y, element.end.y),
      width: Math.max(2, Math.abs(element.end.x - element.start.x)),
      height: Math.max(2, Math.abs(element.end.y - element.start.y))
    };
  }
  return {
    x: element.position.x,
    y: element.position.y,
    width: Math.max(2, element.size.width),
    height: Math.max(2, element.size.height)
  };
}

function getEdgeAnchor(
  bounds: ReturnType<typeof getTargetBounds>,
  toward: Point
): Point {
  const center = {
    x: bounds.x + bounds.width / 2,
    y: bounds.y + bounds.height / 2
  };
  const dx = toward.x - center.x;
  const dy = toward.y - center.y;
  if (Math.hypot(dx, dy) < 0.001) return center;

  const scale = Math.min(
    Math.abs(dx) < 0.001
      ? Number.POSITIVE_INFINITY
      : bounds.width / 2 / Math.abs(dx),
    Math.abs(dy) < 0.001
      ? Number.POSITIVE_INFINITY
      : bounds.height / 2 / Math.abs(dy)
  );
  return {
    x: center.x + dx * scale,
    y: center.y + dy * scale
  };
}

export function getRoadmapGeometry(
  roadmap: RoadmapElement,
  elements: DocumentElement[]
): RoadmapGeometry | null {
  const source = elements.find(
    (element) =>
      element.id === roadmap.sourceElementId &&
      element.type !== "roadmap"
  );
  const target = elements.find(
    (element) =>
      element.id === roadmap.targetElementId &&
      element.type !== "roadmap"
  );
  if (!source || !target || source.id === target.id) return null;

  const sourceBounds = getTargetBounds(source);
  const targetBounds = getTargetBounds(target);
  const sourceCenter = {
    x: sourceBounds.x + sourceBounds.width / 2,
    y: sourceBounds.y + sourceBounds.height / 2
  };
  const targetCenter = {
    x: targetBounds.x + targetBounds.width / 2,
    y: targetBounds.y + targetBounds.height / 2
  };
  const start = getEdgeAnchor(sourceBounds, targetCenter);
  const end = getEdgeAnchor(targetBounds, sourceCenter);
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const length = Math.max(1, Math.hypot(dx, dy));
  const direction = { x: dx / length, y: dy / length };
  const normal = { x: -direction.y, y: direction.x };
  const control1 = {
    x: start.x + length * (
      direction.x * roadmap.control1.x +
      normal.x * roadmap.control1.y
    ),
    y: start.y + length * (
      direction.y * roadmap.control1.x +
      normal.y * roadmap.control1.y
    )
  };
  const control2 = {
    x: end.x + length * (
      direction.x * roadmap.control2.x +
      normal.x * roadmap.control2.y
    ),
    y: end.y + length * (
      direction.y * roadmap.control2.x +
      normal.y * roadmap.control2.y
    )
  };
  const points = [start, control1, control2, end];
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const padding = 12;

  return {
    start,
    end,
    control1,
    control2,
    bounds: {
      x: Math.min(...xs) - padding,
      y: Math.min(...ys) - padding,
      width: Math.max(2, Math.max(...xs) - Math.min(...xs) + padding * 2),
      height: Math.max(2, Math.max(...ys) - Math.min(...ys) + padding * 2)
    }
  };
}

export function refreshRoadmapBounds(
  elements: DocumentElement[]
): DocumentElement[] {
  return elements.map((element) => {
    if (element.type !== "roadmap") return element;
    const geometry = getRoadmapGeometry(element, elements);
    if (!geometry) return element;
    if (
      element.position.x === geometry.bounds.x &&
      element.position.y === geometry.bounds.y &&
      element.size.width === geometry.bounds.width &&
      element.size.height === geometry.bounds.height
    ) {
      return element;
    }

    return {
      ...element,
      position: {
        x: geometry.bounds.x,
        y: geometry.bounds.y
      },
      size: {
        width: geometry.bounds.width,
        height: geometry.bounds.height
      }
    };
  });
}

export function setRoadmapControlPoint(
  geometry: RoadmapGeometry,
  control: "control1" | "control2",
  point: Point
): Partial<RoadmapElement> {
  const start = geometry.start;
  const end = geometry.end;
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const length = Math.max(1, Math.hypot(dx, dy));
  const direction = { x: dx / length, y: dy / length };
  const normal = { x: -direction.y, y: direction.x };
  const origin = control === "control1" ? start : end;
  const relative = {
    x: (point.x - origin.x) / length,
    y: (point.y - origin.y) / length
  };
  const coefficients = {
    x: relative.x * direction.x + relative.y * direction.y,
    y: relative.x * normal.x + relative.y * normal.y
  };

  return control === "control1"
    ? { control1: coefficients }
    : { control2: coefficients };
}

export function getRoadmapDefaults(): Pick<
  RoadmapElement,
  "position" | "size" | "rotation" | "control1" | "control2"
> {
  return {
    position: { x: 0, y: 0 },
    size: { width: 2, height: 2 },
    rotation: 0,
    control1: { x: 0.35, y: 0.22 },
    control2: { x: -0.35, y: 0.22 }
  };
}

export function getRoadmapElementBounds(
  geometry: RoadmapGeometry
): Pick<ElementBase, "position" | "size"> {
  return {
    position: { x: geometry.bounds.x, y: geometry.bounds.y },
    size: {
      width: geometry.bounds.width,
      height: geometry.bounds.height
    }
  };
}
