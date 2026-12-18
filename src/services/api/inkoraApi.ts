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
