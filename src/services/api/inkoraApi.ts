import { apiRequest, apiRequestBlob } from "./client";

export interface ApiUser {
  id: string;
  email: string;
  role: "user" | "admin";
  communityRole: "student" | "advisor";
  communityRoleChangeUsed: boolean;
  communityCode?: string;
  displayName: string;
  isActive: boolean;
  createdAt: string;
}

export async function apiGetHealth() {
  return apiRequest<{
    ok: boolean;
    service: string;
    version: number;
    storage: { fileAttachments: boolean };
  }>("/health");
}

export interface ApiReport {
  id: string;
  user_id: string;
  title: string;
  description: string;
  status: "draft" | "submitted" | "reviewed" | "rejected";
  created_at: string;
  updated_at: string;
  submitted_at: string | null;
  reviewed_at: string | null;
  comments?: Array<{
    id: string;
    body: string;
    author_name: string;
    created_at: string;
  }>;
  attachments?: ApiReportAttachment[];
  author_name?: string;
}

export interface ApiReportAttachment {
  id: string;
  original_filename: string;
  mime_type: string;
  file_size: number;
  created_at: string;
}

export interface ApiAdminUser {
  id: string;
  email: string;
  role: "user" | "admin";
  display_name: string;
  is_active: number;
  created_at: string;
}

export async function apiGetMe() {
  return apiRequest<{ data: ApiUser }>("/auth/me");
}

export async function apiUpdateProfile(displayName: string) {
  return apiRequest<{ data: ApiUser }>("/auth/me", {
    method: "PATCH",
    body: JSON.stringify({ displayName })
  });
}

export async function apiUpdateCommunityRole(communityRole: "student" | "advisor") {
  return apiRequest<{ data: ApiUser }>("/auth/me/community-role", {
    method: "PATCH",
    body: JSON.stringify({ communityRole })
  });
}

export interface ApiCounselorLink {
  id: string;
  advisor_user_id: string;
  student_user_id: string;
  requested_by_user_id: string | null;
  status: "pending" | "active" | "rejected" | "revoked";
  created_at: string;
  advisor_name: string;
  student_name: string;
}

export async function apiCreateCounselorLink(advisorCode: string) {
  return apiRequest<{ data: { id: string; status: "pending" } }>("/counselor/links", {
    method: "POST",
    body: JSON.stringify({ advisorCode })
  });
}

export async function apiListCounselorLinks() {
  return apiRequest<{ data: ApiCounselorLink[] }>("/counselor/links");
}

export async function apiRespondToCounselorLink(
  linkId: string,
  decision: "accept" | "reject"
) {
  return apiRequest<{ data: { id: string; status: "active" | "rejected" } }>(
    `/counselor/links/${encodeURIComponent(linkId)}`,
    { method: "PATCH", body: JSON.stringify({ decision }) }
  );
}

export async function apiListReports(status?: string) {
  const query = status ? `?status=${encodeURIComponent(status)}` : "";
  return apiRequest<{
    data: ApiReport[];
    pagination: { page: number; limit: number };
  }>(`/reports${query}`);
}

export async function apiGetReport(id: string) {
  return apiRequest<{ data: ApiReport }>(`/reports/${encodeURIComponent(id)}`);
}

export async function apiCreateReport(title: string, description: string) {
  return apiRequest<{ data: ApiReport }>("/reports", {
    method: "POST",
    body: JSON.stringify({ title, description })
  });
}

export async function apiUpdateReport(id: string, patch: { title?: string; description?: string }) {
  return apiRequest<{ data: ApiReport }>(`/reports/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(patch)
  });
}

export async function apiSubmitReport(id: string) {
  return apiRequest<{ data: ApiReport }>(`/reports/${encodeURIComponent(id)}/submit`, {
    method: "POST"
  });
}

export async function apiResubmitReport(id: string) {
  return apiRequest<{ data: ApiReport }>(`/reports/${encodeURIComponent(id)}/resubmit`, {
    method: "POST"
  });
}

export async function apiReviewReport(id: string, decision: "reviewed" | "rejected", comment: string) {
  return apiRequest<{ data: ApiReport }>(`/reports/${encodeURIComponent(id)}/review`, {
    method: "POST",
    body: JSON.stringify({ decision, comment })
  });
}

export async function apiAddReportComment(id: string, body: string) {
  return apiRequest<{ data: { ok: boolean } }>(`/reports/${encodeURIComponent(id)}/comments`, {
    method: "POST",
    body: JSON.stringify({ body })
  });
}

export async function apiUploadReportFile(reportId: string, file: File) {
  const form = new FormData();
  form.append("file", file);
  return apiRequest<{ data: { id: string; filename: string; size: number; type: string } }>(
    `/reports/${encodeURIComponent(reportId)}/attachments`,
    { method: "POST", body: form }
  );
}

export async function apiDownloadAttachment(id: string) {
  return apiRequestBlob(`/attachments/${encodeURIComponent(id)}`);
}

export async function apiDeleteAttachment(id: string) {
  return apiRequest<{ data: { ok: boolean } }>(`/attachments/${encodeURIComponent(id)}`, {
    method: "DELETE"
  });
}

export async function apiListAdminUsers() {
  return apiRequest<{ data: ApiAdminUser[] }>("/admin/users");
}

export interface ApiClubRoom {
  id: string;
  host_user_id: string;
  host_name: string;
  title: string;
  description: string;
  status: "live" | "ended";
  created_at: string;
  started_at: string;
  ended_at: string | null;
  participant_count?: number;
  joined?: number;
  cover_image_type?: string | null;
}

export interface ApiClubParticipant {
  room_id: string;
  user_id: string;
  display_name: string;
  community_role: "student" | "advisor";
  can_speak: number;
  speaking_requested: number;
  joined_at: string;
  last_seen_at: string;
  left_at: string | null;
  removed_at: string | null;
}

export type ApiClubSignalType = "offer" | "answer" | "candidate";

export interface ApiClubSignal {
  id: number;
  fromUserId: string;
  type: ApiClubSignalType;
  payload: Record<string, unknown>;
  createdAt: string;
}

export interface ApiClubChatMessage {
  id: number;
  room_id: string;
  user_id: string;
  sender_name: string;
  body: string;
  created_at: string;
}

export interface ApiClubReaction {
  id: number;
  user_id: string;
  display_name: string;
  emoji: string;
  created_at: string;
}

export interface ApiClubRecordingConsent {
  user_id: string;
  display_name: string;
  status: "pending" | "accepted" | "declined";
  responded_at: string | null;
}

export interface ApiClubRecordingSession {
  id: string;
  room_id: string;
  started_by: string;
  status: "pending" | "recording" | "declined" | "ended" | "cancelled";
  created_at: string;
  started_at: string | null;
  ended_at: string | null;
}

export async function apiListLiveClubs() {
  return apiRequest<{ data: ApiClubRoom[] }>("/clubs/live");
}

export async function apiListClubHistory() {
  return apiRequest<{ data: ApiClubRoom[] }>("/clubs/history");
}

export async function apiUploadClubImage(roomId: string, file: File) {
  const form = new FormData();
  form.append("file", file);
  return apiRequest<{ data: { roomId: string; imageType: string } }>(
    `/clubs/${encodeURIComponent(roomId)}/image`,
    { method: "PUT", body: form }
  );
}

export async function apiGetClubImage(roomId: string) {
  return apiRequestBlob(`/clubs/${encodeURIComponent(roomId)}/image`);
}

export async function apiListClubChat(roomId: string, after: number) {
  const query = new URLSearchParams({ after: String(after) });
  return apiRequest<{ data: { messages: ApiClubChatMessage[] } }>(
    `/clubs/${encodeURIComponent(roomId)}/chat?${query}`
  );
}

export async function apiSendClubChat(roomId: string, body: string) {
  return apiRequest<{ data: ApiClubChatMessage }>(`/clubs/${encodeURIComponent(roomId)}/chat`, {
    method: "POST",
    body: JSON.stringify({ body })
  });
}

export async function apiListClubReactions(roomId: string, after: number) {
  const query = new URLSearchParams({ after: String(after) });
  return apiRequest<{ data: { reactions: ApiClubReaction[] } }>(
    `/clubs/${encodeURIComponent(roomId)}/reactions?${query}`
  );
}

export async function apiSendClubReaction(roomId: string, emoji: string) {
  return apiRequest<{ data: { id: number } }>(`/clubs/${encodeURIComponent(roomId)}/reactions`, {
    method: "POST",
    body: JSON.stringify({ emoji })
  });
}

export async function apiStartClubRecording(roomId: string) {
  return apiRequest<{ data: { id: string; roomId: string; startedBy: string; status: string } }>(
    `/clubs/${encodeURIComponent(roomId)}/recordings`,
    { method: "POST" }
  );
}

export async function apiGetClubRecording(roomId: string) {
  return apiRequest<{
    data: {
      session: ApiClubRecordingSession | null;
      consents: ApiClubRecordingConsent[];
    };
  }>(`/clubs/${encodeURIComponent(roomId)}/recordings`);
}

export async function apiRespondClubRecordingConsent(
  roomId: string,
  sessionId: string,
  accepted: boolean
) {
  return apiRequest<{ data: { status: ApiClubRecordingSession["status"] } }>(
    `/clubs/${encodeURIComponent(roomId)}/recordings/${encodeURIComponent(sessionId)}/consent`,
    { method: "POST", body: JSON.stringify({ accepted }) }
  );
}

export async function apiEndClubRecording(roomId: string, sessionId: string) {
  return apiRequest<{ data: { ended: boolean } }>(
    `/clubs/${encodeURIComponent(roomId)}/recordings/${encodeURIComponent(sessionId)}/end`,
    { method: "POST" }
  );
}

export async function apiCreateClub(title: string, description: string) {
  return apiRequest<{
    data: {
      room: ApiClubRoom;
      participants: ApiClubParticipant[];
      inviteToken: string;
    };
  }>("/clubs/create", {
    method: "POST",
    body: JSON.stringify({ title, description })
  });
}

export async function apiGetClub(roomId: string) {
  return apiRequest<{
    data: {
      room: ApiClubRoom;
      participants: ApiClubParticipant[];
      self: ApiClubParticipant | null;
    };
  }>(`/clubs/${encodeURIComponent(roomId)}`);
}

export async function apiJoinClub(roomId: string, inviteToken?: string) {
  return apiRequest<{ data: { participant: ApiClubParticipant; alreadyJoined: boolean } }>(
    `/clubs/${encodeURIComponent(roomId)}/join`,
    { method: "POST", body: JSON.stringify(inviteToken ? { inviteToken } : {}) }
  );
}

export async function apiClubHeartbeat(roomId: string) {
  return apiRequest<{ data: { ok: boolean } }>(`/clubs/${encodeURIComponent(roomId)}/heartbeat`, {
    method: "POST"
  });
}

export async function apiRequestClubToSpeak(roomId: string, requested: boolean) {
  return apiRequest<{ data: { requested: boolean } }>(
    `/clubs/${encodeURIComponent(roomId)}/speak-request`,
    { method: "POST", body: JSON.stringify({ requested }) }
  );
}

export async function apiSetClubSpeaker(roomId: string, userId: string, allowed: boolean) {
  return apiRequest<{ data: { userId: string; canSpeak: boolean } }>(
    `/clubs/${encodeURIComponent(roomId)}/participants/${encodeURIComponent(userId)}/speaker`,
    { method: "POST", body: JSON.stringify({ allowed }) }
  );
}

export async function apiRemoveClubParticipant(roomId: string, userId: string) {
  return apiRequest<{ data: { userId: string; removed: boolean } }>(
    `/clubs/${encodeURIComponent(roomId)}/participants/${encodeURIComponent(userId)}`,
    { method: "DELETE" }
  );
}

export async function apiCreateClubInvite(roomId: string) {
  return apiRequest<{ data: { inviteToken: string } }>(`/clubs/${encodeURIComponent(roomId)}/invite`, {
    method: "POST"
  });
}

export async function apiRevokeClubInvite(roomId: string) {
  return apiRequest<{ data: { revoked: boolean } }>(`/clubs/${encodeURIComponent(roomId)}/invite`, {
    method: "DELETE"
  });
}

export async function apiSendClubSignal(
  roomId: string,
  toUserId: string,
  type: ApiClubSignalType,
  payload: Record<string, unknown>
) {
  return apiRequest<{ data: { id: number } }>(`/clubs/${encodeURIComponent(roomId)}/signals`, {
    method: "POST",
    body: JSON.stringify({ toUserId, type, payload })
  });
}

export async function apiListClubSignals(roomId: string, after: number) {
  const query = new URLSearchParams({ after: String(after) });
  return apiRequest<{ data: { signals: ApiClubSignal[] } }>(
    `/clubs/${encodeURIComponent(roomId)}/signals?${query}`
  );
}

export async function apiLeaveClub(roomId: string) {
  return apiRequest<{ data: { left?: boolean; ended?: boolean } }>(
    `/clubs/${encodeURIComponent(roomId)}/leave`,
    { method: "POST" }
  );
}

export async function apiEndClub(roomId: string) {
  return apiRequest<{ data: { ended: boolean } }>(`/clubs/${encodeURIComponent(roomId)}/end`, {
    method: "POST"
  });
}
