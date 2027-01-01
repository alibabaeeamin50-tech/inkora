import { nanoid } from "nanoid";

import { inkoraDB } from "../../storage/db/inkora.db";
import type { ClubRecordingRecord } from "../../storage/models/storage.types";

export async function saveClubRecording(
  recording: Omit<ClubRecordingRecord, "id" | "createdAt">
): Promise<ClubRecordingRecord> {
  const stored: ClubRecordingRecord = {
    ...recording,
    id: nanoid(),
    createdAt: Date.now()
  };
  await inkoraDB.clubRecordings.add(stored);
  return stored;
}

export async function listClubRecordings(roomId: string): Promise<ClubRecordingRecord[]> {
  return inkoraDB.clubRecordings.where("roomId").equals(roomId).sortBy("createdAt");
}

export async function deleteClubRecording(id: string): Promise<void> {
  await inkoraDB.clubRecordings.delete(id);
}
