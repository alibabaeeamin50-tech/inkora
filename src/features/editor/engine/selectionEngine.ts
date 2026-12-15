
import type {
  DocumentElement,
  StrokeElement,
  LineElement
} from "../../documents/models/element.types";

import type {
  InkPoint
} from "../models/ink.types";

import {
  fitTreeDiagram,
  getTreeSettings
} from "../../tree-diagrams/services/treeDiagramUtils";

export interface ElementBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function getBoundsForElements(
  elements: DocumentElement[]
): ElementBounds | null {
  const selectable = elements.filter((element) => !element.hidden);
  if (selectable.length === 0) return null;

  const bounds = selectable.map(getElementBounds);
  const edges = bounds.reduce(
    (result, item) => ({
      left: Math.min(result.left, item.x),
      top: Math.min(result.top, item.y),
      right: Math.max(result.right, item.x + item.width),
      bottom: Math.max(result.bottom, item.y + item.height)
    }),
    {
      left: Number.POSITIVE_INFINITY,
      top: Number.POSITIVE_INFINITY,
      right: Number.NEGATIVE_INFINITY,
      bottom: Number.NEGATIVE_INFINITY
    }
  );

  return {
    x: edges.left,
    y: edges.top,
    width: edges.right - edges.left,
    height: edges.bottom - edges.top
  };
}

function isPointInsidePolygon(
  point: InkPoint,
  polygon: InkPoint[]
): boolean {
  let inside = false;

  for (
    let currentIndex = 0, previousIndex = polygon.length - 1;
    currentIndex < polygon.length;
    previousIndex = currentIndex++
  ) {
    const current = polygon[currentIndex];
    const previous = polygon[previousIndex];
    if (pointToSegmentDistance(point, current, previous) <= 1) {
      return true;
    }
    const crossesRay =
      (current.y > point.y) !== (previous.y > point.y) &&
      point.x <
        ((previous.x - current.x) * (point.y - current.y)) /
          (previous.y - current.y) +
          current.x;

    if (crossesRay) inside = !inside;
  }

  return inside;
}

export function findElementsInsidePolygon(
  elements: DocumentElement[],
  polygon: InkPoint[]
): DocumentElement[] {
  if (polygon.length < 3) return [];
  const polygonArea = polygon.reduce((area, point, index) => {
    const next = polygon[(index + 1) % polygon.length];
    return area + point.x * next.y - next.x * point.y;
  }, 0);
  if (Math.abs(polygonArea) < 4) return [];

  return elements.filter((element) => {
    if (element.hidden) return false;
    if (element.type === "roadmap") return false;

    if (element.type === "stroke") {
      return (
        element.points.length > 0 &&
        element.points.every((point) =>
          isPointInsidePolygon(point, polygon)
        )
      );
    }

    const bounds = getElementBounds(element);
    const corners: InkPoint[] = [
      { x: bounds.x, y: bounds.y, pressure: 0.5, time: 0 },
      {
        x: bounds.x + bounds.width,
        y: bounds.y,
        pressure: 0.5,
        time: 0
      },
      {
        x: bounds.x + bounds.width,
        y: bounds.y + bounds.height,
        pressure: 0.5,
        time: 0
      },
      {
        x: bounds.x,
        y: bounds.y + bounds.height,
        pressure: 0.5,
        time: 0
      }
    ];

    return corners.every((corner) =>
      isPointInsidePolygon(corner, polygon)
    );
  });
}

export function getElementBounds(
  element: DocumentElement
): ElementBounds {
  // Ink strokes need their actual point bounds.
  if (element.type === "stroke") {
    const points = element.points;

    if (points.length === 0) {
      return {
        ...element.position,
        width: element.size.width,
        height: element.size.height
      };
    }

    const xs = points.map((point) => point.x);
    const ys = points.map((point) => point.y);

    const padding = Math.max(
      4,
      element.style.width / 2
    );

    const minX = Math.min(...xs) - padding;
    const minY = Math.min(...ys) - padding;
    const maxX = Math.max(...xs) + padding;
    const maxY = Math.max(...ys) + padding;

    return {
      x: minX,
      y: minY,
      width: Math.max(2, maxX - minX),
      height: Math.max(2, maxY - minY)
    };
  }

  // Lines store their start/end coordinates
  // in document-page coordinates.
  if (element.type === "line") {
    const minX = Math.min(
      element.start.x,
      element.end.x
    );

    const minY = Math.min(
      element.start.y,
      element.end.y
    );

    return {
      x: minX - element.width / 2,
      y: minY - element.width / 2,
      width: Math.max(
        4,
        Math.abs(element.end.x - element.start.x) +
          element.width
      ),
      height: Math.max(
        4,
        Math.abs(element.end.y - element.start.y) +
          element.width
      )
    };
  }

  return {
    x: element.position.x,
    y: element.position.y,
    width: Math.max(2, element.size.width),
    height: Math.max(2, element.size.height)
  };
}

function pointToSegmentDistance(
  point: InkPoint,
  start: InkPoint,
  end: InkPoint
): number {
  const dx = end.x - start.x;
  const dy = end.y - start.y;

  const lengthSquared = dx * dx + dy * dy;

  if (lengthSquared === 0) {
    return Math.hypot(
      point.x - start.x,
      point.y - start.y
    );
  }

  const projection = Math.max(
    0,
    Math.min(
      1,
      (
        (point.x - start.x) * dx +
        (point.y - start.y) * dy
      ) / lengthSquared
    )
  );

  const nearestX = start.x + projection * dx;
  const nearestY = start.y + projection * dy;

  return Math.hypot(
    point.x - nearestX,
    point.y - nearestY
  );
}

function isInsideBounds(
  point: InkPoint,
  bounds: ElementBounds,
  tolerance = 7
): boolean {
  return (
    point.x >= bounds.x - tolerance &&
    point.x <= bounds.x + bounds.width + tolerance &&
    point.y >= bounds.y - tolerance &&
    point.y <= bounds.y + bounds.height + tolerance
  );
}

function hitTestStroke(
  point: InkPoint,
  stroke: StrokeElement,
  tolerance: number
): boolean {
  const points = stroke.points;

  if (points.length === 0) return false;

  const threshold =
    Math.max(6, stroke.style.width / 2 + tolerance);

  if (points.length === 1) {
    return (
      Math.hypot(
        point.x - points[0].x,
        point.y - points[0].y
      ) <= threshold
    );
  }

  for (let index = 0; index < points.length - 1; index++) {
    if (
      pointToSegmentDistance(
        point,
        points[index],
        points[index + 1]
      ) <= threshold
    ) {
      return true;
    }
  }

  return false;
}

function hitTestLine(
  point: InkPoint,
  line: LineElement,
  tolerance: number
): boolean {
  const start: InkPoint = {
    ...line.start,
    pressure: 0.5,
    time: 0
  };

  const end: InkPoint = {
    ...line.end,
    pressure: 0.5,
    time: 0
  };

  return (
    pointToSegmentDistance(
      point,
      start,
      end
    ) <= line.width / 2 + tolerance
  );
}

export function findElementAtPoint(
  elements: DocumentElement[],
  point: InkPoint,
  tolerance = 9
): DocumentElement | null {
  const sorted = [...elements]
    .filter((element) => !element.hidden)
    .sort((a, b) => b.zIndex - a.zIndex);

  for (const element of sorted) {
    if (element.type === "stroke") {
      if (hitTestStroke(point, element, tolerance)) {
        return element;
      }

      continue;
    }

    if (element.type === "line") {
      if (hitTestLine(point, element, tolerance)) {
        return element;
      }

      continue;
    }

    if (
      isInsideBounds(
        point,
        getElementBounds(element),
        tolerance
      )
    ) {
      return element;
    }
  }

  return null;
}

export function translateElement(
  element: DocumentElement,
  deltaX: number,
  deltaY: number
): DocumentElement {
  if (
    !Number.isFinite(deltaX) ||
    !Number.isFinite(deltaY)
  ) {
    return element;
  }

  if (element.type === "stroke") {
    return {
      ...element,

      position: {
        x: element.position.x + deltaX,
        y: element.position.y + deltaY
      },

      points: element.points.map((point) => ({
        ...point,
        x: point.x + deltaX,
        y: point.y + deltaY
      }))
    };
  }

  if (element.type === "line") {
    return {
      ...element,

      position: {
        x: element.position.x + deltaX,
        y: element.position.y + deltaY
      },

      start: {
        x: element.start.x + deltaX,
        y: element.start.y + deltaY
      },

      end: {
        x: element.end.x + deltaX,
        y: element.end.y + deltaY
      }
    };
  }

  return {
    ...element,

    position: {
      x: element.position.x + deltaX,
      y: element.position.y + deltaY
    }
  };
}

export function resizeElementToBounds(
  element: DocumentElement,
  bounds: ElementBounds
): DocumentElement {
  const previousBounds = getElementBounds(element);
  const scaleX =
    bounds.width / Math.max(1, previousBounds.width);
  const scaleY =
    bounds.height / Math.max(1, previousBounds.height);
  const position = { x: bounds.x, y: bounds.y };
  const size = {
    width: bounds.width,
    height: bounds.height
  };

  if (element.type === "stroke") {
    return {
      ...element,
      position,
      size,
      points: element.points.map((point) => ({
        ...point,
        x: bounds.x + (point.x - previousBounds.x) * scaleX,
        y: bounds.y + (point.y - previousBounds.y) * scaleY
      })),
      style: {
        ...element.style,
        width: Math.max(
          0.5,
          element.style.width * Math.sqrt(scaleX * scaleY)
        )
      }
    };
  }

  if (element.type === "line") {
    return {
      ...element,
      position,
      size,
      start: {
        x: bounds.x + (element.start.x - previousBounds.x) * scaleX,
        y: bounds.y + (element.start.y - previousBounds.y) * scaleY
      },
      end: {
        x: bounds.x + (element.end.x - previousBounds.x) * scaleX,
        y: bounds.y + (element.end.y - previousBounds.y) * scaleY
      },
      width: Math.max(
        0.5,
        element.width * Math.sqrt(scaleX * scaleY)
      )
    };
  }

  if (element.type === "shape") {
    return {
      ...element,
      position,
      size,
      vertices: element.vertices?.map((vertex) => ({
        x: vertex.x * scaleX,
        y: vertex.y * scaleY
      })),
      strokeWidth: Math.max(
        0.5,
        element.strokeWidth * Math.sqrt(scaleX * scaleY)
      )
    };
  }

  if (element.type === "diagram") {
    const settings = getTreeSettings(element);

    return fitTreeDiagram({
      ...element,
      position,
      settings: {
        ...settings,
        nodeWidth: Math.max(60, settings.nodeWidth * scaleX),
        nodeHeight: Math.max(36, settings.nodeHeight * scaleY),
        horizontalGap: Math.max(
          0,
          settings.horizontalGap * scaleX
        ),
        verticalGap: Math.max(
          0,
          settings.verticalGap * scaleY
        )
      }
    });
  }

  return {
    ...element,
    position,
    size
  };
}
