import type {
  ElementBase,
  Point
} from "../../documents/models/element.types";

export const ROADMAP_DESIGN_IDS = [
  "classic",
  "dashed",
  "dotted",
  "bold",
  "double",
  "glow",
  "minimal",
  "soft",
  "arrow",
  "dash-dot"
] as const;

export type RoadmapDesignId =
  typeof ROADMAP_DESIGN_IDS[number];

export const ROADMAP_COLOR_IDS = [
  "violet",
  "ocean",
  "mint",
  "coral",
  "amber",
  "slate",
  "rose",
  "indigo",
  "emerald",
  "mono"
] as const;

export type RoadmapColorId =
  typeof ROADMAP_COLOR_IDS[number];

export interface RoadmapElement extends ElementBase {
  type: "roadmap";
  sourceElementId: string;
  targetElementId: string;
  control1: Point;
  control2: Point;
  designId: RoadmapDesignId;
  colorId: RoadmapColorId;
}
