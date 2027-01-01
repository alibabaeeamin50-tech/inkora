// @vitest-environment jsdom

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  apiListLiveClubs: vi.fn()
}));

vi.mock("../../../services/api/client", () => ({
  isApiConfigured: () => true
}));
vi.mock("../../../services/api/inkoraApi", () => ({
  apiClubHeartbeat: vi.fn(),
  apiCreateClub: vi.fn(),
  apiCreateClubInvite: vi.fn(),
  apiEndClub: vi.fn(),
  apiGetClub: vi.fn(),
  apiJoinClub: vi.fn(),
  apiLeaveClub: vi.fn(),
  apiListClubSignals: vi.fn(),
  apiListLiveClubs: mocks.apiListLiveClubs,
  apiRemoveClubParticipant: vi.fn(),
  apiRequestClubToSpeak: vi.fn(),
  apiRevokeClubInvite: vi.fn(),
  apiSendClubSignal: vi.fn(),
  apiSetClubSpeaker: vi.fn()
}));

import type { CommunityProfileRecord } from "../../storage/models/storage.types";
import { ClubRoom } from "./ClubRoom";

const profile = (role: CommunityProfileRecord["role"]): CommunityProfileRecord => ({
  id: "profile-1",
  name: "آزمایش",
  code: "123456ABCD",
  canonicalCode: "123456ABCD",
  role,
  createdAt: 1
});

describe("ClubRoom", () => {
  afterEach(cleanup);

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.apiListLiveClubs.mockResolvedValue({ data: [] });
  });

  it("lets any signed-in role browse live clubs, while only advisors can start one", async () => {
    const { rerender } = render(
      <ClubRoom profile={profile("student")} initialRoomId={null} initialInviteToken={null} />
    );

    await waitFor(() => expect(mocks.apiListLiveClubs).toHaveBeenCalled());
    expect(screen.getByRole("heading", { name: "جلسه‌های در حال برگزاری" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "شروع یک جلسه" })).toBeNull();

    rerender(
      <ClubRoom profile={profile("advisor")} initialRoomId={null} initialInviteToken={null} />
    );

    expect(screen.getByRole("heading", { name: "شروع یک جلسه" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "شروع کلاب" })).toBeTruthy();
  });
});
