// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  acceptProfile: vi.fn(),
  apiUpdateCommunityRole: vi.fn()
}));

vi.mock("../../auth/context/AuthProvider", () => ({
  useAuth: () => ({ acceptProfile: mocks.acceptProfile })
}));
vi.mock("../../../services/api/inkoraApi", () => ({
  apiUpdateCommunityRole: mocks.apiUpdateCommunityRole
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() }
}));

import { CommunityRoleChange } from "./CommunityRoleChange";

const profile = {
  id: "user-1",
  email: "student@example.test",
  role: "user" as const,
  communityRole: "student" as const,
  communityRoleChangeUsed: false,
  displayName: "Student",
  isActive: true,
  createdAt: "2026-01-01T00:00:00.000Z"
};

describe("CommunityRoleChange", () => {
  afterEach(cleanup);

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("saves the selected role through the API and accepts its D1 profile", async () => {
    const updatedProfile = {
      ...profile,
      communityRole: "advisor" as const,
      communityRoleChangeUsed: true
    };
    mocks.apiUpdateCommunityRole.mockResolvedValueOnce({ data: updatedProfile });
    render(<CommunityRoleChange user={profile} />);

    fireEvent.click(screen.getByRole("button", { name: /مشاور/ }));
    fireEvent.click(screen.getByRole("button", { name: "ذخیره نقش" }));

    await waitFor(() => {
      expect(mocks.apiUpdateCommunityRole).toHaveBeenCalledWith("advisor");
      expect(mocks.acceptProfile).toHaveBeenCalledWith(updatedProfile);
    });
  });

  it("locks role selection after the one-time change was used", () => {
    render(<CommunityRoleChange user={{ ...profile, communityRoleChangeUsed: true }} />);

    expect((screen.getByRole("button", { name: /مشاور/ }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "ذخیره نقش" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText("فرصت تغییر یک‌باره استفاده شده است.")).toBeTruthy();
  });
});
