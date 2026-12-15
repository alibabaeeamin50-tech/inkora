
import type {
  EraserMode
} from "./ink.types";

export type ToolbarPosition = "top" | "side";

export type ToolbarSize =
  | "compact"
  | "standard"
  | "wide";

export type InteractionMode =
  | "ink"
  | "navigation";

export const MAX_CANVAS_SCROLL_EXTENT = 3000;
export const DEFAULT_HORIZONTAL_SCROLL_EXTENT = 320;
export const DEFAULT_VERTICAL_SCROLL_EXTENT = 480;

export interface EditorPreferences {
  toolbarPosition: ToolbarPosition;
  toolbarSize: ToolbarSize;

  interactionMode: InteractionMode;
  horizontalScrollExtent: number;
  verticalScrollExtent: number;

  selectedColor: string;
  recentColors: string[];

  eraserMode: EraserMode;
  eraserSize: number;

  shapeRecognitionEnabled: boolean;
}

export const DEFAULT_EDITOR_PREFERENCES: EditorPreferences = {
  toolbarPosition: "top",
  toolbarSize: "standard",

  interactionMode: "ink",

  horizontalScrollExtent: DEFAULT_HORIZONTAL_SCROLL_EXTENT,
  verticalScrollExtent: DEFAULT_VERTICAL_SCROLL_EXTENT,

  selectedColor: "#25243B",

  recentColors: [
    "#25243B",
    "#695CFA",
    "#FF6F61",
    "#28C7AD"
  ],

  eraserMode: "stroke",
  eraserSize: 24,

  shapeRecognitionEnabled: true
};
