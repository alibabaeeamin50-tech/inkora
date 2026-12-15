import type { DocumentModel } from "../../documents/models/document.types";

import { inkoraDB } from "../db/inkora.db";

export async function saveDocument(
  document: DocumentModel
): Promise<void> {
  const updatedDocument: DocumentModel = {
    ...document,
    updatedAt: Date.now()
  };

  await inkoraDB.documents.put(updatedDocument);
}

export async function getDocument(
  id: string
): Promise<DocumentModel | undefined> {
  return inkoraDB.documents.get(id);
}

export async function getAllDocuments(): Promise<DocumentModel[]> {
  return inkoraDB.documents
    .orderBy("updatedAt")
    .reverse()
    .toArray();
}

export async function deleteDocument(
  id: string
): Promise<void> {
  await inkoraDB.transaction(
    "rw",
    inkoraDB.documents,
    inkoraDB.media,
    inkoraDB.collaborationSnapshots,
    async () => {
      await inkoraDB.documents.delete(id);

      await inkoraDB.media
        .where("documentId")
        .equals(id)
        .delete();

      await inkoraDB.collaborationSnapshots
        .where("documentId")
        .equals(id)
        .delete();
    }
  );
}
