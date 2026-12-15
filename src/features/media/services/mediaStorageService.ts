import { nanoid } from "nanoid";

import type {
  MediaBlobRecord
} from "../../storage/models/storage.types";

import { inkoraDB } from "../../storage/db/inkora.db";

import { detectImportedFile } from "../../library/services/fileType";

const MAX_MEDIA_SIZE = 500 * 1024 * 1024;

export async function saveVisualAttachment(
  documentId: string,
  file: File
): Promise<{
  attachment: MediaBlobRecord;
  mediaType: "image" | "video";
}> {
  const fileInfo = detectImportedFile(file);

  if (
    !fileInfo ||
    (fileInfo.kind !== "image" &&
      fileInfo.kind !== "video")
  ) {
    throw new Error("فقط فایل تصویر یا ویدئو قابل افزودن است.");
  }

  if (file.size === 0) {
    throw new Error("فایل انتخاب‌شده خالی است.");
  }

  if (file.size > MAX_MEDIA_SIZE) {
    throw new Error("حجم فایل نباید بیشتر از ۵۰۰ مگابایت باشد.");
  }

  const attachment: MediaBlobRecord = {
    id: nanoid(),
    documentId,
    mimeType: fileInfo.mimeType,
    fileName: file.name,
    blob: file,
    createdAt: Date.now()
  };

  await inkoraDB.media.add(attachment);

  return {
    attachment,
    mediaType: fileInfo.kind
  };
}

export function getVisualAttachment(
  attachmentId: string
): Promise<MediaBlobRecord | undefined> {
  return inkoraDB.media.get(attachmentId);
}
