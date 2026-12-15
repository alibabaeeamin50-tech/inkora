
export type TreeDiagramDirection =
  | "vertical"
  | "horizontal";

export type TreeDiagramLineStyle =
  | "solid"
  | "dashed"
  | "dotted";

export type TreeDiagramDesignId =
  | "classic"
  | "rounded"
  | "pill"
  | "outline"
  | "glass"
  | "shadow"
  | "flat"
  | "gradient"
  | "double"
  | "soft"
  | "sharp"
  | "minimal"
  | "academic"
  | "neon"
  | "card"
  | "ribbon"
  | "badge"
  | "compact"
  | "elegant"
  | "pastel";

export type TreeDiagramColorId =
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
  | "berry"
  | "sky"
  | "lavender"
  | "forest"
  | "sunset"
  | "aqua"
  | "plum"
  | "graphite"
  | "lemon"
  | "ruby";

export interface TreeDiagramSettings {
  direction: TreeDiagramDirection;

  nodeWidth: number;
  nodeHeight: number;

  horizontalGap: number;
  verticalGap: number;

  lineWidth: number;
  lineStyle: TreeDiagramLineStyle;

  designId: TreeDiagramDesignId;
  colorId: TreeDiagramColorId;
}

export const DEFAULT_TREE_SETTINGS: TreeDiagramSettings = {
  direction: "vertical",

  nodeWidth: 170,
  nodeHeight: 64,

  horizontalGap: 55,
  verticalGap: 90,

  lineWidth: 2,
  lineStyle: "solid",

  designId: "rounded",
  colorId: "violet"
};
