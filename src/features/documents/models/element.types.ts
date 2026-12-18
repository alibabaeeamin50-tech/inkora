import type {
  InkPoint,
  InkStyle
} from "../../editor/models/ink.types";

import type {
  TreeDiagramSettings
} from "../../tree-diagrams/models/treeDiagram.types";

import type {
  TaskListColorId,
  TaskListDesignId
} from "../../planner/models/taskList.types";

import type {
  TimelineElement
} from "../../timelines/models/timeline.types";

import type {
  ChartElement
} from "../../charts/models/chart.types";

import type {
  RoadmapElement
} from "../../roadmaps/models/roadmap.types";

export interface Point {
  x: number;
  y: number;
}

export interface ElementSize {
  width: number;
  height: number;
}

export interface ElementBase {
  id: string;
  linkCode?: string;
  linkedElementIds?: string[];
  position: Point;
  size: ElementSize;
  rotation: number;
  zIndex: number;
  locked?: boolean;
  hidden?: boolean;
}

export interface StrokeElement extends ElementBase {
  type: "stroke";
  points: InkPoint[];
  style: InkStyle;
}

export type ShapeKind =
  | "rectangle"
  | "square"
  | "ellipse"
  | "circle"
  | "triangle"
  | "triangle-equilateral"
  | "triangle-isosceles"
  | "triangle-right"
  | "triangle-scalene"
  | "rhombus"
  | "parallelogram"
  | "trapezoid"
  | "kite"
  | "quadrilateral"
  | "pentagon"
  | "hexagon"
  | "heptagon"
  | "octagon"
  | "star"
  | "heart"
  | "cloud"
  | "speech-bubble"
  | "moon"
  | "lightning"
  | `polygon-${5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20 | 21 | 22 | 23 | 24 | 25 | 26 | 27 | 28 | 29 | 30 | 31 | 32}`
  | `star-${4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17}`
  | `gear-${5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14}`
  | `burst-${8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19}`
  | "arrow-right"
  | "arrow-left"
  | "arrow-up"
  | "arrow-down"
  | "double-arrow-horizontal"
  | "double-arrow-vertical"
  | "chevron"
  | "cross"
  | "plus"
  | "tag"
  | "pentagon-arrow"
  | "hexagon-arrow";

export type ShapeDesignId =
  | "classic" | "soft" | "outline" | "bold" | "dashed"
  | "dotted" | "glow" | "glass" | "pastel" | "ink"
  | "minimal" | "double-line" | "shadow" | "vivid"
  | "sketch" | "soft-outline" | "neon" | "muted"
  | "heavy-outline" | "translucent";

export interface ShapeElement extends ElementBase {
  type: "shape";
  shapeKind: ShapeKind;
  designId?: ShapeDesignId;

  /**
   * رأس‌های شکل در مختصات محلی خود شکل.
   * برای چندضلعی‌ها استفاده می‌شود.
   */
  vertices?: Point[];

  fill: string;
  stroke: string;
  strokeWidth: number;
}

export interface LineElement extends ElementBase {
  type: "line";
  start: Point;
  end: Point;
  color: string;
  width: number;
  lineStyle: "solid" | "dashed" | "dotted";
}

export interface TextElement extends ElementBase {
  type: "text";
  text: string;
  color: string;
  fontSize: number;
  fontFamily: string;
  align: "right" | "left" | "center" | "justify";
}

export interface MediaElement extends ElementBase {
  type: "media";
  mediaType: "image" | "video" | "audio";
  attachmentId: string;
  title?: string;
  embeddedPptxAudio?: boolean;

  compact?: boolean;
  durationMs?: number;
}

export interface StickyNoteElement extends ElementBase {
  type: "sticky-note";
  text: string;
  background: string;
  color: string;
}

export type TableDesignId =
  | "classic"
  | "minimal"
  | "striped"
  | "bordered"
  | "rounded"
  | "academic"
  | "modern"
  | "compact"
  | "colorful"
  | "elegant";

export type TableColorId =
  | "violet"
  | "ocean"
  | "mint"
  | "coral"
  | "amber"
  | "slate"
  | "rose"
  | "indigo"
  | "emerald"
  | "mono";

export interface TableCell {
  id: string;
  value: string;
  checked?: boolean;
  highlighted?: boolean;
  available?: boolean;
  startTime?: string;
  endTime?: string;
}

export interface TableElement extends ElementBase {
  type: "table";

  title: string;

  rows: TableCell[][];

  designId: TableDesignId;
  colorId: TableColorId;

  hasHeaderRow: boolean;

  isPlanner?: boolean;
  isWeeklyPlanner?: boolean;
  hasTimeColumn?: boolean;
}

export interface DiagramNode {
  id: string;
  label: string;
  position: Point;

  collapsed?: boolean;
}

export interface DiagramEdge {
  id: string;
  source: string;
  target: string;

  // Independent branch label.
  label?: string;
}

export interface DiagramElement extends ElementBase {
  type: "diagram";

  title?: string;

  nodes: DiagramNode[];
  edges: DiagramEdge[];

  settings?: TreeDiagramSettings;
}


export interface LinkElement extends ElementBase {
  type: "link";
  url: string;
  title: string;
}

export interface TaskListElement extends ElementBase {
  type: "task-list";
  title?: string;
  designId?: TaskListDesignId;
  colorId?: TaskListColorId;
  tasks: Array<{
    id: string;
    text: string;
    completed: boolean;
    dueDate?: string;
  }>;
}

export type TextCardTemplateId =
  | "minimal"
  | "outline"
  | "soft"
  | "top-accent"
  | "side-accent"
  | "dashed"
  | "quote"
  | "underline"
  | "elevated"
  | "glass";

export type TextCardColorId =
  | "violet"
  | "ocean"
  | "mint"
  | "coral"
  | "amber"
  | "slate"
  | "rose"
  | "indigo"
  | "emerald"
  | "mono"
  | "transparent";

export interface TextCardElement extends ElementBase {
  type: "text-card";
  content: string;
  templateId: TextCardTemplateId;
  colorId: TextCardColorId;
  textColor: string;
}

export interface IconElement extends ElementBase {
  type: "icon";
  iconName: string;
  color: string;
  animation?: string;
}

export type DocumentElement =
  | StrokeElement
  | ShapeElement
  | LineElement
  | TextElement
  | MediaElement
  | StickyNoteElement
  | TableElement
  | ChartElement
  | DiagramElement
  | LinkElement
  | TaskListElement
  | TextCardElement
  | TimelineElement
  | RoadmapElement
  | IconElement;