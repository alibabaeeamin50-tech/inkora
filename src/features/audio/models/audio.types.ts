export type AudioRecorderStatus =
  | "idle"
  | "recording"
  | "paused"
  | "ready";

export interface AudioAttachmentInfo {
  attachmentId: string;
  documentId: string;
  fileName: string;
  mimeType: string;
  size: number;
  createdAt: number;
}

export interface AudioAddRequest {
  file: File;
  pageId: string;
  durationMs?: number;
}