
export type InkTool =
  | "ballpoint"
  | "fountain"
  | "fineliner"
  | "mechanical-pencil"
  | "soft-pencil"
  | "brush"
  | "marker"
  | "highlighter"
  | "calligraphy"
  | "neon-pen";

export type EditorTool =
  | InkTool
  | "eraser"
  | "select";

export type EraserMode =
  | "stroke"
  | "area";

export interface InkPoint {
  x: number;
  y: number;
  pressure: number;
  time: number;
  tiltX?: number;
  tiltY?: number;
}

export interface InkStyle {
  color: string;
  width: number;
  opacity: number;
  smoothing: number;
  thinning: number;
  tool: InkTool;
}

export interface EraserSettings {
  mode: EraserMode;
  size: number;
}
