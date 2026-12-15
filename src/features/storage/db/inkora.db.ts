import Dexie, { type Table } from "dexie";

import type { DocumentModel } from "../../documents/models/document.types";

import type {
  CollaborationSnapshotRecord,
  MediaBlobRecord,
  AppSettingRecord
} from "../models/storage.types";

export class InkoraDatabase extends Dexie {
  documents!: Table<DocumentModel, string>;

  media!: Table<MediaBlobRecord, string>;

  settings!: Table<AppSettingRecord, string>;

  collaborationSnapshots!: Table<CollaborationSnapshotRecord, string>;

  constructor() {
    super("inkora-local");

    this.version(1).stores({
      documents: "id, kind, updatedAt",
      media: "id, documentId, mimeType",
      settings: "key"
    });

    this.version(2).stores({
      documents: "id, kind, updatedAt",
      media: "id, documentId, mimeType",
      settings: "key",
      collaborationSnapshots: "id, documentId, lineageId, revisionId"
    });
  }
}

export const inkoraDB = new InkoraDatabase();
