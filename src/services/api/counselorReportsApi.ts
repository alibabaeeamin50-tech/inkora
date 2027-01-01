import { apiRequest } from "./client";

export interface ApiCounselorReport {
  id: string;
  link_id: string;
  student_user_id: string;
  kind: "morning" | "final";
  report_date: string;
  payload: Record<string, unknown>;
  status: "submitted" | "accepted" | "rejected";
  review_comment: string | null;
  submitted_at: string;
  reviewed_at: string | null;
}

export async function apiCreateCounselorReport(
  linkId: string,
  kind: ApiCounselorReport["kind"],
  reportDate: string,
  payload: Record<string, unknown>
) {
  return apiRequest<{ data: ApiCounselorReport }>(
    `/counselor/links/${encodeURIComponent(linkId)}/reports/${kind}`,
    { method: "POST", body: JSON.stringify({ reportDate, payload }) }
  );
}

export async function apiListCounselorReports(linkId: string) {
  return apiRequest<{ data: ApiCounselorReport[] }>(
    `/counselor/links/${encodeURIComponent(linkId)}/reports`
  );
}

export async function apiReviewCounselorReport(
  reportId: string,
  decision: "accepted" | "rejected",
  comment: string
) {
  return apiRequest<{ data: { id: string; status: "accepted" | "rejected"; comment: string } }>(
    `/counselor/reports/${encodeURIComponent(reportId)}/review`,
    { method: "PATCH", body: JSON.stringify({ decision, comment }) }
  );
}
