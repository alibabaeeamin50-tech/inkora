import type {
  DocumentElement
} from "./element.types";

import type {
  NoteAppearance
} from "../../notes/models/noteAppearance.types";

import type {
  PageLineStyleConfig
} from "./pageLine.types";

export type DocumentKind = "note" | "pdf" | "pptx";

export type PageBackgroundType =
  | "plain"
  | "ruled"
  | "grid"
  | "dots"
  | "rounded-squares"
  | "soft-circles"
  | "waves"
  | "diagonal-dashes"
  | "hexagons"
  | "diamonds"
  | "corner-frame"
  | "arches"
  | "confetti"
  | "isometric-cubes"
  | "image";

export interface PageBackground {
  type: PageBackgroundType;
  color: string;
  lineStyle?: PageLineStyleConfig;
  imageAttachmentId?: string;
}

export interface PageScrollExtent {
  horizontal: number;
  vertical: number;
}

export interface DocumentPage {
  id: string;

  pageNumber: number;

  background: PageBackground;

  scrollExtent?: PageScrollExtent;

  pdfPageIndex?: number;

  pptxSlideIndex?: number;

  elements: DocumentElement[];
}

export interface DocumentSource {
  attachmentId: string;
  fileName: string;
  mimeType: string;
  pageCount: number;
}

export interface DocumentCollaboration {
  lineageId: string;
  revisionId: string;
  baseRevisionId?: string;
  attachmentAliases?: Record<string, string>;
}

export interface DocumentModel {
  id: string;

  kind: DocumentKind;

  title: string;

  folderId?: string;

  pages: DocumentPage[];

  source?: DocumentSource;

  pptxAudioImported?: boolean;

  /**
   * Custom appearance for notes.
   * PDF documents do not require this property.
   */
  appearance?: NoteAppearance;

  collaboration?: DocumentCollaboration;

  createdAt: number;

  updatedAt: number;

  schemaVersion: 1;
}

export interface DocumentFolderRecord {
  id: string;
  name: string;
  color: string;
  patternIndex: number;
  createdAt: number;
  updatedAt: number;
}
