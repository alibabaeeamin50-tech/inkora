
import { nanoid } from "nanoid";

import type {
  DiagramElement,
  DiagramNode,
  DiagramEdge
} from "../../documents/models/element.types";

import type {
  TreeDiagramSettings
} from "../models/treeDiagram.types";

import {
  DEFAULT_TREE_SETTINGS
} from "../constants/treeDiagramStyles";

export interface PositionedTreeNode {
  node: DiagramNode;
  x: number;
  y: number;
  width: number;
  height: number;
  hiddenCount: number;
  hasChildren: boolean;
}

export interface PositionedTreeEdge {
  edge: DiagramEdge;

  path: string;

  labelX: number;
  labelY: number;
}

export interface TreeLayoutResult {
  nodes: PositionedTreeNode[];
  edges: PositionedTreeEdge[];

  width: number;
  height: number;
}

interface TreeNodeSize {
  width: number;
  height: number;
}

function measureLabelWidth(label: string): number {
  return Array.from(label).reduce(
    (width, character) => {
      if (/\s/.test(character)) return width + 4;
      if (/[MW@#%&]/.test(character)) return width + 9;
      if (/[ilI.,'!|]/.test(character)) return width + 4;
      return width + 7;
    },
    0
  );
}

function getNodeSize(
  node: DiagramNode,
  settings: TreeDiagramSettings
): TreeNodeSize {
  const lines = node.label.split(/\r?\n/);
  const measuredWidth = Math.max(
    0,
    ...lines.map(measureLabelWidth)
  );
  const maxAutoWidth = Math.max(settings.nodeWidth, 360);
  const width = Math.max(
    settings.nodeWidth,
    Math.min(maxAutoWidth, measuredWidth + 32)
  );
  const contentWidth = Math.max(1, width - 32);
  const lineCount = lines.reduce(
    (total, line) =>
      total + Math.max(1, Math.ceil(measureLabelWidth(line) / contentWidth)),
    0
  );

  return {
    width: Math.ceil(width),
    height: Math.max(
      settings.nodeHeight,
      32 + lineCount * 18
    )
  };
}

export function getTreeSettings(
  diagram: DiagramElement
): TreeDiagramSettings {
  return {
    ...DEFAULT_TREE_SETTINGS,
    ...diagram.settings
  };
}

function getChildrenMap(
  nodes: DiagramNode[],
  edges: DiagramEdge[]
): Map<string, string[]> {
  const nodeIds = new Set(
    nodes.map((node) => node.id)
  );

  const result = new Map<string, string[]>();

  for (const edge of edges) {
    if (
      !nodeIds.has(edge.source) ||
      !nodeIds.has(edge.target) ||
      edge.source === edge.target
    ) {
      continue;
    }

    const children = result.get(edge.source) ?? [];

    if (!children.includes(edge.target)) {
      children.push(edge.target);
    }

    result.set(edge.source, children);
  }

  return result;
}

function countDescendants(
  id: string,
  childrenMap: Map<string, string[]>,
  visited = new Set<string>()
): number {
  if (visited.has(id)) return 0;

  visited.add(id);

  const children = childrenMap.get(id) ?? [];

  let count = children.length;

  for (const childId of children) {
    count += countDescendants(
      childId,
      childrenMap,
      visited
    );
  }

  return count;
}

export function calculateTreeLayout(
  diagram: DiagramElement
): TreeLayoutResult {
  const settings = getTreeSettings(diagram);

  const {
    direction,
    nodeWidth,
    nodeHeight,
    horizontalGap,
    verticalGap
  } = settings;

  const padding = 28;

  const nodeMap = new Map(
    diagram.nodes.map((node) => [
      node.id,
      node
    ])
  );

  const nodeSizes = new Map(
    diagram.nodes.map((node) => [
      node.id,
      getNodeSize(node, settings)
    ])
  );

  const getSize = (id: string): TreeNodeSize =>
    nodeSizes.get(id) ?? {
      width: nodeWidth,
      height: nodeHeight
    };

  const childrenMap = getChildrenMap(
    diagram.nodes,
    diagram.edges
  );

  const incomingIds = new Set(
    diagram.edges
      .filter((edge) => nodeMap.has(edge.target))
      .map((edge) => edge.target)
  );

  let rootNodes = diagram.nodes.filter(
    (node) => !incomingIds.has(node.id)
  );

  if (rootNodes.length === 0 && diagram.nodes.length) {
    rootNodes = [diagram.nodes[0]];
  }

  const positions = new Map<
    string,
    { x: number; y: number; width: number; height: number }
  >();

  const layoutNodes: PositionedTreeNode[] = [];

  const visibleChildren = (
    node: DiagramNode
  ): string[] => {
    if (node.collapsed) return [];

    return childrenMap.get(node.id) ?? [];
  };

  const levelSizes: number[] = [];

  const collectLevelSizes = (
    id: string,
    depth: number,
    path = new Set<string>()
  ) => {
    if (path.has(id)) return;

    const node = nodeMap.get(id);
    if (!node) return;

    const size = getSize(id);
    const dimension =
      direction === "vertical" ? size.height : size.width;
    levelSizes[depth] = Math.max(
      levelSizes[depth] ?? 0,
      dimension
    );

    const nextPath = new Set(path);
    nextPath.add(id);

    for (const childId of visibleChildren(node)) {
      collectLevelSizes(childId, depth + 1, nextPath);
    }
  };

  for (const root of rootNodes) {
    collectLevelSizes(root.id, 0);
  }

  const levelOffsets: number[] = [];
  const depthGap =
    direction === "vertical" ? verticalGap : horizontalGap;
  let totalDepthSize = 0;

  for (let depth = 0; depth < levelSizes.length; depth += 1) {
    levelOffsets[depth] = totalDepthSize;
    totalDepthSize += levelSizes[depth] ?? 0;

    if (depth < levelSizes.length - 1) {
      totalDepthSize += depthGap;
    }
  }

  const getVisibleSubtreeCount = (
    id: string,
    path = new Set<string>()
  ): number => {
    if (path.has(id)) return 0;

    const node = nodeMap.get(id);

    if (!node) return 0;

    const nextPath = new Set(path);
    nextPath.add(id);

    let result = 0;

    for (const childId of visibleChildren(node)) {
      result += 1 + getVisibleSubtreeCount(
        childId,
        nextPath
      );
    }

    return result;
  };

  const hiddenCountFor = (
    id: string
  ): number => {
    return countDescendants(
      id,
      childrenMap
    );
  };

  const widthCache = new Map<string, number>();
  const heightCache = new Map<string, number>();

  // ----------------------------------------
  // VERTICAL MEASUREMENT
  // ----------------------------------------

  const measureWidth = (
    id: string,
    path = new Set<string>()
  ): number => {
    if (widthCache.has(id)) {
      return widthCache.get(id)!;
    }

    if (path.has(id)) return getSize(id).width;

    const node = nodeMap.get(id);

    if (!node) return nodeWidth;

    const nextPath = new Set(path);
    nextPath.add(id);

    const childIds = visibleChildren(node);

    const childrenWidth = childIds.reduce(
      (total, childId) =>
        total + measureWidth(childId, nextPath),
      0
    );

    const childrenGap =
      Math.max(0, childIds.length - 1) *
      horizontalGap;

    const result = Math.max(
      getSize(id).width,
      childrenWidth + childrenGap
    );

    widthCache.set(id, result);

    return result;
  };

  // ----------------------------------------
  // HORIZONTAL MEASUREMENT
  // ----------------------------------------

  const measureHeight = (
    id: string,
    path = new Set<string>()
  ): number => {
    if (heightCache.has(id)) {
      return heightCache.get(id)!;
    }

    if (path.has(id)) return getSize(id).height;

    const node = nodeMap.get(id);

    if (!node) return nodeHeight;

    const nextPath = new Set(path);
    nextPath.add(id);

    const childIds = visibleChildren(node);

    const childrenHeight = childIds.reduce(
      (total, childId) =>
        total + measureHeight(childId, nextPath),
      0
    );

    const childrenGap =
      Math.max(0, childIds.length - 1) *
      verticalGap;

    const result = Math.max(
      getSize(id).height,
      childrenHeight + childrenGap
    );

    heightCache.set(id, result);

    return result;
  };

  // ----------------------------------------
  // PLACE VERTICAL TREE
  // ----------------------------------------

  const placeVertical = (
    id: string,
    left: number,
    depth: number,
    path = new Set<string>()
  ) => {
    if (path.has(id)) return;

    const node = nodeMap.get(id);

    if (!node) return;

    const nextPath = new Set(path);
    nextPath.add(id);

    const subtreeWidth = measureWidth(id);
    const size = getSize(id);

    const x =
      left + (subtreeWidth - size.width) / 2;

    const y =
      padding +
      (levelOffsets[depth] ?? 0);

    positions.set(id, { x, y, ...size });

    const childIds = visibleChildren(node);

    layoutNodes.push({
      node,
      x,
      y,
      ...size,
      hasChildren:
        (childrenMap.get(id)?.length ?? 0) > 0,
      hiddenCount: node.collapsed
        ? hiddenCountFor(id)
        : 0
    });

    const childrenWidth = childIds.reduce(
      (total, childId) =>
        total + measureWidth(childId),
      0
    ) +
      Math.max(0, childIds.length - 1) *
      horizontalGap;

    let childLeft =
      left + (subtreeWidth - childrenWidth) / 2;

    for (const childId of childIds) {
      const childWidth = measureWidth(childId);

      placeVertical(
        childId,
        childLeft,
        depth + 1,
        nextPath
      );

      childLeft +=
        childWidth + horizontalGap;
    }
  };

  // ----------------------------------------
  // PLACE HORIZONTAL TREE
  // ----------------------------------------

  const placeHorizontal = (
    id: string,
    top: number,
    depth: number,
    path = new Set<string>()
  ) => {
    if (path.has(id)) return;

    const node = nodeMap.get(id);

    if (!node) return;

    const nextPath = new Set(path);
    nextPath.add(id);

    const subtreeHeight = measureHeight(id);
    const size = getSize(id);

    const x =
      padding +
      (levelOffsets[depth] ?? 0);

    const y =
      top + (subtreeHeight - size.height) / 2;

    positions.set(id, { x, y, ...size });

    const childIds = visibleChildren(node);

    layoutNodes.push({
      node,
      x,
      y,
      ...size,
      hasChildren:
        (childrenMap.get(id)?.length ?? 0) > 0,
      hiddenCount: node.collapsed
        ? hiddenCountFor(id)
        : 0
    });

    const childrenHeight = childIds.reduce(
      (total, childId) =>
        total + measureHeight(childId),
      0
    ) +
      Math.max(0, childIds.length - 1) *
      verticalGap;

    let childTop =
      top + (subtreeHeight - childrenHeight) / 2;

    for (const childId of childIds) {
      const childHeight = measureHeight(childId);

      placeHorizontal(
        childId,
        childTop,
        depth + 1,
        nextPath
      );

      childTop +=
        childHeight + verticalGap;
    }
  };

  // ----------------------------------------
  // ROOTS
  // ----------------------------------------

  let totalWidth = 0;
  let totalHeight = 0;

  if (direction === "vertical") {
    totalWidth = rootNodes.reduce(
      (total, node) =>
        total + measureWidth(node.id),
      0
    ) +
      Math.max(0, rootNodes.length - 1) *
      horizontalGap;

    let rootLeft = padding;

    for (const root of rootNodes) {
      const rootWidth = measureWidth(root.id);

      placeVertical(
        root.id,
        rootLeft,
        0
      );

      rootLeft += rootWidth + horizontalGap;
    }

    totalHeight =
      padding * 2 +
      totalDepthSize;
  } else {
    totalHeight = rootNodes.reduce(
      (total, node) =>
        total + measureHeight(node.id),
      0
    ) +
      Math.max(0, rootNodes.length - 1) *
      verticalGap;

    let rootTop = padding;

    for (const root of rootNodes) {
      const rootHeight = measureHeight(root.id);

      placeHorizontal(
        root.id,
        rootTop,
        0
      );

      rootTop += rootHeight + verticalGap;
    }

    totalWidth =
      padding * 2 +
      totalDepthSize;
  }

  // ----------------------------------------
  // CONNECTIONS
  // ----------------------------------------

  const layoutEdges: PositionedTreeEdge[] = [];

  for (const edge of diagram.edges) {
    const source = positions.get(edge.source);
    const target = positions.get(edge.target);

    if (!source || !target) continue;

    let startX: number;
    let startY: number;
    let endX: number;
    let endY: number;
    let path: string;

    if (direction === "vertical") {
      startX = source.x + source.width / 2;
      startY = source.y + source.height;

      endX = target.x + target.width / 2;
      endY = target.y;

      const curveY =
        (startY + endY) / 2;

      path = [
        `M ${startX} ${startY}`,
        `C ${startX} ${curveY}`,
        `${endX} ${curveY}`,
        `${endX} ${endY}`
      ].join(" ");
    } else {
      startX = source.x + source.width;
      startY = source.y + source.height / 2;

      endX = target.x;
      endY = target.y + target.height / 2;

      const curveX =
        (startX + endX) / 2;

      path = [
        `M ${startX} ${startY}`,
        `C ${curveX} ${startY}`,
        `${curveX} ${endY}`,
        `${endX} ${endY}`
      ].join(" ");
    }

    layoutEdges.push({
      edge,
      path,

      labelX: (startX + endX) / 2,

      labelY: (startY + endY) / 2 - 10
    });
  }

  return {
    nodes: layoutNodes,
    edges: layoutEdges,

    width: Math.max(260, totalWidth + padding * 2),
    height: Math.max(170, totalHeight)
  };
}

// ----------------------------------------
// RESIZE DOCUMENT ELEMENT TO TREE CONTENT
// ----------------------------------------

export function fitTreeDiagram(
  diagram: DiagramElement
): DiagramElement {
  const layout = calculateTreeLayout(diagram);

  return {
    ...diagram,

    size: {
      width: Math.ceil(layout.width),
      height: Math.ceil(layout.height)
    }
  };
}

// ----------------------------------------
// CREATE ROOT DIAGRAM
// ----------------------------------------

export function createTreeDiagram(
  rootLabel = "موضوع اصلی"
): DiagramElement {
  const root: DiagramNode = {
    id: nanoid(),
    label: rootLabel,

    position: {
      x: 0,
      y: 0
    },

    collapsed: false
  };

  const diagram: DiagramElement = {
    id: nanoid(),
    type: "diagram",

    title: rootLabel,

    position: {
      x: 30,
      y: 130
    },

    size: {
      width: 260,
      height: 170
    },

    rotation: 0,
    zIndex: 1,

    nodes: [root],
    edges: [],

    settings: {
      ...DEFAULT_TREE_SETTINGS
    }
  };

  return fitTreeDiagram(diagram);
}

// ----------------------------------------
// ADD CHILD BRANCH
// ----------------------------------------

export function addTreeChild(
  diagram: DiagramElement,
  parentId: string,
  nodeLabel = "گره جدید",
  edgeLabel = "شاخه جدید"
): DiagramElement {
  if (
    diagram.nodes.length >= 250 ||
    !diagram.nodes.some((node) => node.id === parentId)
  ) {
    return diagram;
  }

  const child: DiagramNode = {
    id: nanoid(),
    label: nodeLabel,

    position: {
      x: 0,
      y: 0
    },

    collapsed: false
  };

  const edge: DiagramEdge = {
    id: nanoid(),
    source: parentId,
    target: child.id,
    label: edgeLabel
  };

  const nodes = diagram.nodes.map((node) =>
    node.id === parentId
      ? {
          ...node,
          collapsed: false
        }
      : node
  );

  return fitTreeDiagram({
    ...diagram,
    nodes: [...nodes, child],
    edges: [...diagram.edges, edge]
  });
}

// ----------------------------------------
// DELETE NODE AND ITS DESCENDANTS
// ----------------------------------------

export function removeTreeSubtree(
  diagram: DiagramElement,
  nodeId: string
): DiagramElement {
  const incoming = diagram.edges.find(
    (edge) => edge.target === nodeId
  );

  // Keep the root node.
  if (!incoming) return diagram;

  const childrenMap = getChildrenMap(
    diagram.nodes,
    diagram.edges
  );

  const removedIds = new Set<string>();

  const collect = (id: string) => {
    if (removedIds.has(id)) return;

    removedIds.add(id);

    for (const childId of childrenMap.get(id) ?? []) {
      collect(childId);
    }
  };

  collect(nodeId);

  const nodes = diagram.nodes.filter(
    (node) => !removedIds.has(node.id)
  );

  const edges = diagram.edges.filter(
    (edge) =>
      !removedIds.has(edge.source) &&
      !removedIds.has(edge.target)
  );

  return fitTreeDiagram({
    ...diagram,
    nodes,
    edges
  });
}

// ----------------------------------------
// TOGGLE NODE COLLAPSE
// ----------------------------------------

export function toggleTreeNode(
  diagram: DiagramElement,
  nodeId: string
): DiagramElement {
  const nodes = diagram.nodes.map((node) =>
    node.id === nodeId
      ? {
          ...node,
          collapsed: !node.collapsed
        }
      : node
  );

  return fitTreeDiagram({
    ...diagram,
    nodes
  });
}
