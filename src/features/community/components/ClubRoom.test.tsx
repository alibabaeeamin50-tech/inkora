// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  apiGetClub: vi.fn(),
  apiGetClubRecording: vi.fn(),
  apiJoinClub: vi.fn(),
  apiLeaveClub: vi.fn(),
  apiListClubChat: vi.fn(),
  apiListClubSignals: vi.fn(),
  apiListClubReactions: vi.fn(),
  apiListLiveClubs: vi.fn(),
  apiSendClubChat: vi.fn(),
  apiSendClubSignal: vi.fn(),
  listClubRecordings: vi.fn()
}));

vi.mock("../../../services/api/client", () => ({
  isApiConfigured: () => true
}));
vi.mock("../../../services/api/inkoraApi", () => ({
  apiClubHeartbeat: vi.fn(),
  apiCreateClub: vi.fn(),
  apiCreateClubInvite: vi.fn(),
  apiEndClub: vi.fn(),
  apiEndClubRecording: vi.fn(),
  apiGetClub: mocks.apiGetClub,
  apiGetClubRecording: mocks.apiGetClubRecording,
  apiJoinClub: mocks.apiJoinClub,
  apiLeaveClub: mocks.apiLeaveClub,
  apiListClubChat: mocks.apiListClubChat,
  apiListClubHistory: vi.fn().mockResolvedValue({ data: [] }),
  apiListClubSignals: mocks.apiListClubSignals,
  apiListClubReactions: mocks.apiListClubReactions,
  apiListLiveClubs: mocks.apiListLiveClubs,
  apiRemoveClubParticipant: vi.fn(),
  apiRequestClubToSpeak: vi.fn(),
  apiRevokeClubInvite: vi.fn(),
  apiSendClubChat: mocks.apiSendClubChat,
  apiSendClubReaction: vi.fn().mockResolvedValue({ data: { id: 1 } }),
  apiSendClubSignal: mocks.apiSendClubSignal,
  apiStartClubRecording: vi.fn(),
  apiSetClubSpeaker: vi.fn(),
  apiRespondClubRecordingConsent: vi.fn(),
  apiUploadClubImage: vi.fn()
}));
vi.mock("../services/clubRecordingStorage", () => ({
  deleteClubRecording: vi.fn(),
  listClubRecordings: mocks.listClubRecordings,
  saveClubRecording: vi.fn()
}));

import type { CommunityProfileRecord } from "../../storage/models/storage.types";
import { ClubRoom } from "./ClubRoom";

class FakePeerConnection {
  static instances: FakePeerConnection[] = [];
  signalingState = "stable";
  iceConnectionState = "new";
  localDescription: RTCSessionDescriptionInit | null = null;
  onsignalingstatechange: (() => void) | null = null;
  transceivers: Array<{
    direction: RTCRtpTransceiverDirection;
    sender: { replaceTrack: ReturnType<typeof vi.fn> };
  }> = [];

  constructor() {
    FakePeerConnection.instances.push(this);
  }

  addTransceiver(_kind: string, init: { direction: RTCRtpTransceiverDirection }) {
    const transceiver = {
      direction: init.direction,
      sender: { replaceTrack: vi.fn().mockResolvedValue(undefined) }
    };
    this.transceivers.push(transceiver);
    return transceiver;
  }

  async createOffer(): Promise<RTCSessionDescriptionInit> {
    return { type: "offer", sdp: "test-offer" };
  }

  async setLocalDescription(description: RTCSessionDescriptionInit): Promise<void> {
    this.localDescription = description;
    this.signalingState = "have-local-offer";
  }

  close(): void {}
}

const profile = (role: CommunityProfileRecord["role"]): CommunityProfileRecord => ({
  id: "profile-1",
  name: "آزمایش",
  code: "123456ABCD",
  canonicalCode: "123456ABCD",
  role,
  createdAt: 1
});

describe("ClubRoom", () => {
  const mediaDevicesDescriptor = Object.getOwnPropertyDescriptor(navigator, "mediaDevices");

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    if (mediaDevicesDescriptor) {
      Object.defineProperty(navigator, "mediaDevices", mediaDevicesDescriptor);
    } else {
      Reflect.deleteProperty(navigator, "mediaDevices");
    }
  });

  beforeEach(() => {
    vi.clearAllMocks();
    FakePeerConnection.instances = [];
    mocks.apiListLiveClubs.mockResolvedValue({ data: [] });
    mocks.apiListClubChat.mockResolvedValue({ data: { messages: [] } });
    mocks.apiListClubSignals.mockResolvedValue({ data: { signals: [] } });
    mocks.apiListClubReactions.mockResolvedValue({ data: { reactions: [] } });
    mocks.apiLeaveClub.mockResolvedValue({ data: { left: true } });
    mocks.apiSendClubSignal.mockResolvedValue({ data: { id: 1 } });
    mocks.apiGetClubRecording.mockResolvedValue({ data: { session: null, consents: [] } });
    mocks.listClubRecordings.mockResolvedValue([]);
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

  it("offers an explicit audio playback action after joining a club", async () => {
    const onSessionActiveChange = vi.fn();
    const participant = {
      room_id: "room-1",
      user_id: "profile-1",
      display_name: "آزمایش",
      community_role: "student" as const,
      can_speak: 0,
      speaking_requested: 0,
      joined_at: "2026-01-01T00:00:00.000Z",
      last_seen_at: "2026-01-01T00:00:00.000Z",
      left_at: null,
      removed_at: null
    };
    mocks.apiJoinClub.mockResolvedValue({ data: {} });
    mocks.apiGetClub.mockResolvedValue({
      data: {
        room: {
          id: "room-1",
          host_user_id: "advisor-1",
          host_name: "مشاور",
          title: "جلسه آزمایشی",
          description: "",
          status: "live",
          created_at: "2026-01-01T00:00:00.000Z",
          started_at: "2026-01-01T00:00:00.000Z",
          ended_at: null
        },
        participants: [participant],
        self: participant
      }
    });

    render(
      <ClubRoom
        profile={profile("student")}
        initialRoomId="room-1"
        initialInviteToken={null}
        onSessionActiveChange={onSessionActiveChange}
      />
    );

    const enableAudioButton = await screen.findByRole("button", { name: "فعال‌کردن صدای دریافتی" });
    expect(mocks.apiJoinClub).toHaveBeenCalledWith("room-1", undefined);
    await waitFor(() => expect(onSessionActiveChange).toHaveBeenCalledWith(true));

    fireEvent.click(enableAudioButton);

    expect(await screen.findByRole("button", { name: "صدای دریافتی فعال است" })).toBeTruthy();
  });

  it("provides twenty animated chat emojis and five live reaction actions", async () => {
    const participant = {
      room_id: "room-1",
      user_id: "profile-1",
      display_name: "آزمایش",
      community_role: "student" as const,
      can_speak: 0,
      speaking_requested: 0,
      joined_at: "2026-01-01T00:00:00.000Z",
      last_seen_at: "2026-01-01T00:00:00.000Z",
      left_at: null,
      removed_at: null
    };
    const room = {
      id: "room-1",
      host_user_id: "advisor-1",
      host_name: "مشاور",
      title: "جلسه آزمایشی",
      description: "",
      status: "live" as const,
      created_at: "2026-01-01T00:00:00.000Z",
      started_at: "2026-01-01T00:00:00.000Z",
      ended_at: null
    };
    mocks.apiJoinClub.mockResolvedValue({ data: {} });
    mocks.apiGetClub.mockResolvedValue({
      data: { room, participants: [participant], self: participant }
    });
    mocks.apiSendClubChat.mockResolvedValue({
      data: {
        id: 1,
        room_id: room.id,
        user_id: participant.user_id,
        sender_name: participant.display_name,
        body: "❤️",
        created_at: "2026-01-01T00:00:00.000Z"
      }
    });

    render(
      <ClubRoom profile={profile("student")} initialRoomId="room-1" initialInviteToken={null} />
    );

    expect(await screen.findByRole("button", { name: "ارسال واکنش 👏" })).toBeTruthy();
    for (const emoji of ["❤️", "😂", "🎉", "👍"]) {
      expect(screen.getByRole("button", { name: `ارسال واکنش ${emoji}` })).toBeTruthy();
    }
    fireEvent.click(await screen.findByRole("button", { name: "بازکردن بانک ایموجی" }));
    const emojiPicker = screen.getByLabelText("بانک ایموجی");
    expect(emojiPicker.querySelectorAll("button")).toHaveLength(20);
    fireEvent.click(screen.getByRole("button", { name: "قلب" }));
    await waitFor(() => expect(mocks.apiSendClubChat).toHaveBeenCalledWith("room-1", "❤️"));
  });

  it("attaches an authorized microphone without renegotiating the fixed audio transceiver", async () => {
    const ownParticipant = {
      room_id: "room-1",
      user_id: "profile-1",
      display_name: "آزمایش",
      community_role: "student" as const,
      can_speak: 1,
      speaking_requested: 0,
      joined_at: "2026-01-01T00:00:00.000Z",
      last_seen_at: "2026-01-01T00:00:00.000Z",
      left_at: null,
      removed_at: null
    };
    const advisor = {
      ...ownParticipant,
      user_id: "advisor-1",
      display_name: "مشاور",
      community_role: "advisor" as const
    };
    const room = {
      id: "room-1",
      host_user_id: advisor.user_id,
      host_name: advisor.display_name,
      title: "جلسه آزمایشی",
      description: "",
      status: "live" as const,
      created_at: "2026-01-01T00:00:00.000Z",
      started_at: "2026-01-01T00:00:00.000Z",
      ended_at: null
    };
    mocks.apiJoinClub.mockResolvedValue({ data: {} });
    mocks.apiGetClub.mockResolvedValue({
      data: { room, participants: [advisor, ownParticipant], self: ownParticipant }
    });
    vi.stubGlobal("RTCPeerConnection", FakePeerConnection);
    const track = { stop: vi.fn() };
    const stream = {
      getAudioTracks: () => [track],
      getTracks: () => [track]
    } as unknown as MediaStream;
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia: vi.fn().mockResolvedValue(stream) }
    });

    render(
      <ClubRoom profile={profile("student")} initialRoomId="room-1" initialInviteToken={null} />
    );

    fireEvent.click(await screen.findByRole("button", { name: "روشن‌کردن میکروفون" }));

    await waitFor(() => {
      expect(FakePeerConnection.instances[0]?.transceivers[0]?.sender.replaceTrack)
        .toHaveBeenCalledWith(track);
    });
    expect(FakePeerConnection.instances).toHaveLength(1);
    expect(FakePeerConnection.instances[0]?.transceivers[0]?.direction).toBe("sendrecv");
    expect(mocks.apiSendClubSignal).not.toHaveBeenCalledWith(
      "room-1",
      advisor.user_id,
      "offer",
      expect.anything()
    );
  });
});
