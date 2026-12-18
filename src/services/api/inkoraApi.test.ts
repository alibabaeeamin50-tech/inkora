import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./client", () => ({
  apiRequest: vi.fn(),
  apiRequestBlob: vi.fn()
}));

import { apiRequest } from "./client";
import {
  apiCreateReport,
  apiCreateCounselorLink,
  apiGetHealth,
  apiListCounselorLinks,
  apiRespondToCounselorLink,
  apiUpdateCommunityRole,
  apiUpdateProfile,
  apiUploadReportFile
} from "./inkoraApi";

describe("INKORA API adapter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("updates only the current account display name through the authenticated API", async () => {
    vi.mocked(apiRequest).mockResolvedValueOnce({
      data: {
        id: "user-id",
        email: "a@example.test",
        role: "user",
        communityRole: "student",
        communityRoleChangeUsed: false,
        communityCode: "0123456789",
        displayName: "Updated",
        isActive: true,
        createdAt: "2026-01-01T00:00:00.000Z"
      }
    });

    await apiUpdateProfile("Updated");

    expect(apiRequest).toHaveBeenCalledWith("/auth/me", {
      method: "PATCH",
      body: JSON.stringify({ displayName: "Updated" })
    });
  });

  it("requests a one-time community-role change from the authenticated API", async () => {
    vi.mocked(apiRequest).mockResolvedValueOnce({
      data: { communityRole: "advisor", communityRoleChangeUsed: true }
    });
    await apiUpdateCommunityRole("advisor");

    expect(apiRequest).toHaveBeenCalledWith("/auth/me/community-role", {
      method: "PATCH",
      body: JSON.stringify({ communityRole: "advisor" })
    });
  });

  it("creates, lists, and responds to counselor-code link requests", async () => {
    vi.mocked(apiRequest)
      .mockResolvedValueOnce({ data: { id: "link-1", status: "pending" } })
      .mockResolvedValueOnce({ data: [] })
      .mockResolvedValueOnce({ data: { id: "link-1", status: "active" } });

    await apiCreateCounselorLink("0123456789");
    await apiListCounselorLinks();
    await apiRespondToCounselorLink("link-1", "accept");

    expect(apiRequest).toHaveBeenNthCalledWith(1, "/counselor/links", {
      method: "POST",
      body: JSON.stringify({ advisorCode: "0123456789" })
    });
    expect(apiRequest).toHaveBeenNthCalledWith(2, "/counselor/links");
    expect(apiRequest).toHaveBeenNthCalledWith(3, "/counselor/links/link-1", {
      method: "PATCH",
      body: JSON.stringify({ decision: "accept" })
    });
  });

  it("creates and uploads reports through the API adapter", async () => {
    vi.mocked(apiRequest)
      .mockResolvedValueOnce({ data: { id: "r1", title: "Daily", status: "draft" } })
      .mockResolvedValueOnce({ data: { id: "a1", filename: "proof.pdf" } });

    await apiCreateReport("Daily", "Tasks");
    await apiUploadReportFile("r1", new File(["pdf"], "proof.pdf", { type: "application/pdf" }));

    expect(apiRequest).toHaveBeenNthCalledWith(
      1,
      "/reports",
      expect.objectContaining({ method: "POST" })
    );
    expect(apiRequest).toHaveBeenNthCalledWith(
      2,
      "/reports/r1/attachments",
      expect.objectContaining({ method: "POST", body: expect.any(FormData) })
    );
  });

  it("reads file storage availability from health", async () => {
    vi.mocked(apiRequest).mockResolvedValueOnce({
      ok: true,
      service: "inkora-api",
      version: 1,
      storage: { fileAttachments: false }
    });

    await expect(apiGetHealth()).resolves.toMatchObject({
      storage: { fileAttachments: false }
    });
    expect(apiRequest).toHaveBeenCalledWith("/health");
  });
});
