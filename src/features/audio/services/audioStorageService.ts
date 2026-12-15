import { nanoid } from "nanoid";

import { inkoraDB } from "../../storage/db/inkora.db";

import type {
  MediaBlobRecord
} from "../../storage/models/storage.types";

import {
  validateAudioFile
} from "./audioFileUtils";

export async function saveAudioAttachment(
  documentId: string,
  file: Blob,
  fileName: string
): Promise<MediaBlobRecord> {
  const audioFile =
    file instanceof File
      ? file
      : new File(
          [file],
          fileName,
          {
            type: file.type || "audio/webm"
          }
        );

  const validationError =
    validateAudioFile(audioFile);

  if (validationError) {
    throw new Error(validationError);
  }

  const record: MediaBlobRecord = {
    id: nanoid(),

    documentId,

    mimeType:
      audioFile.type || "audio/octet-stream",

    fileName: audioFile.name,

    blob: audioFile,

    createdAt: Date.now()
  };

  await inkoraDB.media.add(record);

  return record;
}

export async function getAudioAttachment(
  attachmentId: string
): Promise<MediaBlobRecord | undefined> {
  return inkoraDB.media.get(attachmentId);
}

export async function deleteAudioAttachment(
  attachmentId: string
): Promise<void> {
  await inkoraDB.media.delete(attachmentId);
}