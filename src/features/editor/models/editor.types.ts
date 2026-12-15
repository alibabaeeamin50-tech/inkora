import type { DocumentKind } from "../../documents/models/document.types";
import type { DocumentElement } from "../../documents/models/element.types";

export type SharedEditorTool =
  | "select"
  | "pen"
  | "pencil"
  | "marker"
  | "highlighter"
  | "eraser"
  | "text"
  | "image"
  | "video"
  | "audio"
  | "shape"
  | "line"
  | "table"
  | "chart"
  | "diagram"
  | "sticky-note"
  | "icon"
  | "link";

export interface EditorCommand {
  type: "add" | "update" | "delete";
  elementId: string;
  payload?: Partial<DocumentElement>;
}

export interface EditorContext {
  documentId: string;
  documentKind: DocumentKind;
  pageId: string;
}
