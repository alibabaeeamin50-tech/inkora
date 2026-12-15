import type { DocumentModel } from "../../documents/models/document.types";

export interface MediaBlobRecord {
  id: string;

  documentId: string;

  mimeType: string;

  fileName: string;

  blob: Blob;

  createdAt: number;
}

export interface CollaborationSnapshotRecord {
  id: string;
  documentId: string;
  lineageId: string;
  revisionId: string;
  document: DocumentModel;
}

export interface AppSettingRecord {
  key: string;

  value: unknown;

  updatedAt: number;
}
