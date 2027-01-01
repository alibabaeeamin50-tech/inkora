import { inkoraDB } from "../../../storage/db/inkora.db";
import type { StudyRoomSettingRecord } from "../../../storage/models/storage.types";

const BACKGROUND_SETTING_ID = "background";

export function getStudyRoomBackground(): Promise<StudyRoomSettingRecord | undefined> {
  return inkoraDB.studyRoomSettings.get(BACKGROUND_SETTING_ID);
}

export async function saveStudyRoomBackground(
  backgroundImage: Blob,
  backgroundMimeType: string
): Promise<void> {
  await inkoraDB.studyRoomSettings.put({
    id: BACKGROUND_SETTING_ID,
    backgroundImage,
    backgroundMimeType,
    updatedAt: Date.now()
  });
}

export async function clearStudyRoomBackground(): Promise<void> {
  await inkoraDB.studyRoomSettings.delete(BACKGROUND_SETTING_ID);
}
