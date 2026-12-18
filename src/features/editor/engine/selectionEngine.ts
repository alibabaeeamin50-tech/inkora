
import type {
  DocumentElement,
  StrokeElement,
  LineElement
} from "../../documents/models/element.types";

import type {
  InkPoint
} from "../models/ink.types";

import { nanoid } from "nanoid";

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

export function findElementsInsideBounds(
  elements: DocumentElement[],
  selectionBounds: ElementBounds
): DocumentElement[] {
  if (
    !Number.isFinite(selectionBounds.x) ||
    !Number.isFinite(selectionBounds.y) ||
    selectionBounds.width < 4 ||
    selectionBounds.height < 4
  ) {
    return [];
  }

  const selectionRight =
    selectionBounds.x + selectionBounds.width;
  const selectionBottom =
    selectionBounds.y + selectionBounds.height;

  return elements.filter((element) => {
    if (element.hidden) return false;
    const bounds = getElementBounds(element);
    return (
      bounds.x >= selectionBounds.x &&
      bounds.y >= selectionBounds.y &&
      bounds.x + bounds.width <= selectionRight &&
      bounds.y + bounds.height <= selectionBottom
    );
  });
}

export function duplicateElements(
  elements: DocumentElement[],
  existingElements: DocumentElement[],
  offset = 24
): DocumentElement[] {
  const idMap = new Map(
    elements.map((element) => [element.id, nanoid()])
  );
  const firstZIndex =
    Math.max(0, ...existingElements.map((element) => element.zIndex)) + 1;

  return elements.map((element, index) => {
    const translated = translateElement(
      structuredClone(element),
      offset,
      offset
    );
    const duplicate = {
      ...translated,
      id: idMap.get(element.id)!,
      zIndex: firstZIndex + index,
      locked: false,
      linkedElementIds: element.linkedElementIds?.map(
        (id) => idMap.get(id) ?? id
      )
    };

    delete duplicate.linkCode;

    if (duplicate.type === "diagram") {
      const nodeIdMap = new Map(
        duplicate.nodes.map((node) => [node.id, nanoid()])
      );
      const edgeIdMap = new Map(
        duplicate.edges.map((edge) => [edge.id, nanoid()])
      );
      duplicate.nodes = duplicate.nodes.map((node) => ({
        ...node,
        id: nodeIdMap.get(node.id)!
      }));
      duplicate.edges = duplicate.edges.map((edge) => ({
        ...edge,
        id: edgeIdMap.get(edge.id)!,
        source: nodeIdMap.get(edge.source) ?? edge.source,
        target: nodeIdMap.get(edge.target) ?? edge.target
      }));
    } else if (duplicate.type === "table") {
      duplicate.rows = duplicate.rows.map((row) =>
        row.map((cell) => ({
          ...cell,
          id: nanoid()
        }))
      );
    } else if (duplicate.type === "timeline") {
      const entryIdMap = new Map(
        duplicate.entries.map((entry) => [entry.id, nanoid()])
      );
      duplicate.entries = duplicate.entries.map((entry) => ({
        ...entry,
        id: entryIdMap.get(entry.id)!,
        parentId: entry.parentId
          ? entryIdMap.get(entry.parentId) ?? entry.parentId
          : undefined
      }));
    } else if (duplicate.type === "task-list") {
      duplicate.tasks = duplicate.tasks.map((task) => ({
        ...task,
        id: nanoid()
      }));
    } else if (duplicate.type === "roadmap") {
      duplicate.sourceElementId =
        idMap.get(duplicate.sourceElementId) ?? duplicate.sourceElementId;
      duplicate.targetElementId =
        idMap.get(duplicate.targetElementId) ?? duplicate.targetElementId;
    }

    return duplicate;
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
