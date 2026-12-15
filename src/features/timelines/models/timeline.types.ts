import type { ElementBase } from "../../documents/models/element.types";

export const TIMELINE_DESIGN_IDS = [
  "classic",
  "soft",
  "minimal",
  "outline",
  "glass",
  "shadow",
  "gradient",
  "double",
  "compact",
  "card",
  "pill",
  "ticket",
  "neon",
  "academic",
  "dashed",
  "ribbon",
  "elegant",
  "contrast",
  "modern",
  "timeline"
] as const;

export type TimelineDesignId =
  typeof TIMELINE_DESIGN_IDS[number];

export const TIMELINE_COLOR_IDS = [
  "violet",
  "ocean",
  "mint",
  "coral",
  "amber",
  "slate",
  "rose",
  "indigo",
  "emerald",
  "mono",
  "berry",
  "sky",
  "lavender",
  "forest",
  "sunset",
  "aqua",
  "plum",
  "graphite",
  "lemon",
  "ruby",
  "teal",
  "navy",
  "cherry",
  "peach",
  "olive",
  "turquoise",
  "magenta",
  "ice",
  "bronze",
  "orchid"
] as const;

export type TimelineColorId =
  typeof TIMELINE_COLOR_IDS[number];

export type TimelineStatus =
  | "completed"
  | "in-progress"
  | "upcoming";

export interface TimelineEntry {
  id: string;
  parentId?: string;
  title: string;
  phase: string;
  date: string;
  status: TimelineStatus;
}

export interface TimelineElement extends ElementBase {
  type: "timeline";
  title: string;
  entries: TimelineEntry[];
  designId: TimelineDesignId;
  colorId: TimelineColorId;
}
