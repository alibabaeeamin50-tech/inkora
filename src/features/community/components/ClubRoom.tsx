import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  AudioLines,
  CheckCheck,
  CircleStop,
  Check,
  Copy,
  Download,
  DoorOpen,
  Headphones,
  ImagePlus,
  Link2,
  Mic,
  MicOff,
  Radio,
  Send,
  Smile,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserMinus,
  UsersRound,
  Volume2,
  X
} from "lucide-react";

import type { CommunityProfileRecord } from "../../storage/models/storage.types";
import { isApiConfigured } from "../../../services/api/client";
import {
  apiClubHeartbeat,
  apiCreateClub,
  apiCreateClubInvite,
  apiEndClubRecording,
  apiEndClub,
  apiGetClubImage,
  apiGetClubRecording,
  apiGetClub,
  apiJoinClub,
  apiLeaveClub,
  apiListClubChat,
  apiListClubHistory,
  apiListClubReactions,
  apiListClubSignals,
  apiListLiveClubs,
  apiRemoveClubParticipant,
  apiRequestClubToSpeak,
  apiRevokeClubInvite,
  apiSendClubSignal,
  apiSendClubChat,
  apiSendClubReaction,
  apiStartClubRecording,
  apiSetClubSpeaker,
  apiRespondClubRecordingConsent,
  apiUploadClubImage,
  type ApiClubChatMessage,
  type ApiClubParticipant,
  type ApiClubReaction,
  type ApiClubRecordingConsent,
  type ApiClubRecordingSession,
  type ApiClubRoom,
  type ApiClubSignal
} from "../../../services/api/inkoraApi";
import {
  deleteClubRecording,
  listClubRecordings,
  saveClubRecording
} from "../services/clubRecordingStorage";
import type { ClubRecordingRecord } from "../../storage/models/storage.types";
import styles from "./ClubRoom.module.css";

interface ClubRoomProps {
  profile: CommunityProfileRecord;
  initialRoomId: string | null;
  initialInviteToken: string | null;
  onSessionActiveChange?: (active: boolean) => void;
}

interface PeerConnectionEntry {
  connection: RTCPeerConnection;
  audioTransceiver: RTCRtpTransceiver;
  permissionSignature: string;
  pendingCandidates: RTCIceCandidateInit[];
}

const CHAT_EMOJIS = [
  { emoji: "😀", label: "شاد", motion: "bounce" },
  { emoji: "😂", label: "خنده", motion: "shake" },
  { emoji: "🥰", label: "علاقه", motion: "pulse" },
  { emoji: "😍", label: "عاشقانه", motion: "pulse" },
  { emoji: "😎", label: "باحال", motion: "float" },
  { emoji: "🤔", label: "فکر", motion: "tilt" },
  { emoji: "🤩", label: "هیجان", motion: "sparkle" },
  { emoji: "🥳", label: "جشن", motion: "bounce" },
  { emoji: "😴", label: "خواب", motion: "float" },
  { emoji: "😭", label: "گریه", motion: "shake" },
  { emoji: "😅", label: "خنده عصبی", motion: "shake" },
  { emoji: "🤯", label: "شگفتی", motion: "pop" },
  { emoji: "👏", label: "دست زدن", motion: "clap" },
  { emoji: "👍", label: "تأیید", motion: "bounce" },
  { emoji: "👎", label: "مخالفت", motion: "tilt" },
  { emoji: "❤️", label: "قلب", motion: "pulse" },
  { emoji: "🔥", label: "آتش", motion: "flicker" },
  { emoji: "✨", label: "درخشش", motion: "sparkle" },
  { emoji: "🎉", label: "جشن", motion: "pop" },
  { emoji: "🙏", label: "سپاس", motion: "float" }
] as const;

const LIVE_REACTIONS = ["👏", "❤️", "😂", "🎉", "👍"] as const;

interface LocalRecorder {
  recorder: MediaRecorder;
  chunks: Blob[];
  roomId: string;
  sessionId: string;
  speakerId: string;
  speakerName: string;
  roomTitle: string;
  startedAt: number;
}

function signalDescription(
  payload: Record<string, unknown>,
  type: "offer" | "answer"
): RTCSessionDescriptionInit | null {
  if (payload.type !== type || typeof payload.sdp !== "string") return null;
  return { type, sdp: payload.sdp };
}

function signalCandidate(payload: Record<string, unknown>): RTCIceCandidateInit | null {
  if (typeof payload.candidate !== "string") return null;
  return {
    candidate: payload.candidate,
    sdpMid: typeof payload.sdpMid === "string" ? payload.sdpMid : null,
    sdpMLineIndex: typeof payload.sdpMLineIndex === "number" ? payload.sdpMLineIndex : null,
    usernameFragment: typeof payload.usernameFragment === "string"
      ? payload.usernameFragment
      : undefined
  };
}

async function applySignal(
  roomId: string,
  signal: ApiClubSignal,
  entry: PeerConnectionEntry,
  canSend: boolean,
  localTrack: MediaStreamTrack | null
): Promise<void> {
  const connection = entry.connection;
  if (signal.type === "candidate") {
    const candidate = signalCandidate(signal.payload);
    if (!candidate) throw new Error("پیام اتصال صوتی نامعتبر دریافت شد.");
    if (connection.remoteDescription) {
      await connection.addIceCandidate(candidate);
    } else {
      entry.pendingCandidates.push(candidate);
    }
    return;
  }

  const description = signalDescription(signal.payload, signal.type);
  if (!description) throw new Error("توضیحات اتصال صوتی نامعتبر دریافت شد.");
  if (signal.type === "offer") {
    await entry.audioTransceiver.sender.replaceTrack(canSend ? localTrack : null);
    await connection.setRemoteDescription(description);
    for (const candidate of entry.pendingCandidates.splice(0)) {
      await connection.addIceCandidate(candidate);
    }
    const answer = await connection.createAnswer();
    await connection.setLocalDescription(answer);
    const localDescription = connection.localDescription;
    if (localDescription?.sdp) {
      await apiSendClubSignal(roomId, signal.fromUserId, "answer", {
        type: localDescription.type,
        sdp: localDescription.sdp
      });
    }
    return;
  }
  if (connection.signalingState === "have-local-offer") {
    await connection.setRemoteDescription(description);
    for (const candidate of entry.pendingCandidates.splice(0)) {
      await connection.addIceCandidate(candidate);
    }
  }
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function makeInviteUrl(roomId: string, token: string): string {
  const url = new URL(window.location.href);
  url.searchParams.set("club", roomId);
  url.searchParams.set("invite", token);
  return url.toString();
}

export function ClubRoom({
  profile,
  initialRoomId,
  initialInviteToken,
  onSessionActiveChange
}: ClubRoomProps) {
  const apiConfigured = isApiConfigured();
  const [rooms, setRooms] = useState<ApiClubRoom[]>([]);
  const [historyRooms, setHistoryRooms] = useState<ApiClubRoom[]>([]);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(initialRoomId);
  const [room, setRoom] = useState<ApiClubRoom | null>(null);
  const [participants, setParticipants] = useState<ApiClubParticipant[]>([]);
  const [self, setSelf] = useState<ApiClubParticipant | null>(null);
  const [joined, setJoined] = useState(false);
  const [microphoneEnabled, setMicrophoneEnabled] = useState(false);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  const [chatMessages, setChatMessages] = useState<ApiClubChatMessage[]>([]);
  const [chatDraft, setChatDraft] = useState("");
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);
  const [liveReactions, setLiveReactions] = useState<ApiClubReaction[]>([]);
  const [recordingSession, setRecordingSession] = useState<ApiClubRecordingSession | null>(null);
  const [recordingConsents, setRecordingConsents] = useState<ApiClubRecordingConsent[]>([]);
  const [savedRecordings, setSavedRecordings] = useState<ClubRecordingRecord[]>([]);
  const [roomImageUrls, setRoomImageUrls] = useState<Record<string, string>>({});
  const [audioPlaybackEnabled, setAudioPlaybackEnabled] = useState(false);
  const [audioConnectionIssue, setAudioConnectionIssue] = useState(false);
  const [audioProtocolIssue, setAudioProtocolIssue] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [inviteToken, setInviteToken] = useState<string | null>(null);
  const [shareUrl, setShareUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [loadingRooms, setLoadingRooms] = useState(apiConfigured);
  const [error, setError] = useState<string | null>(
    apiConfigured ? null : "برای استفاده از کلاب، اتصال Backend باید تنظیم شده باشد."
  );
  const peerConnections = useRef(new Map<string, PeerConnectionEntry>());
  const audioElements = useRef(new Map<string, HTMLAudioElement>());
  const localStream = useRef<MediaStream | null>(null);
  const signalCursor = useRef(0);
  const chatCursor = useRef(0);
  const reactionCursor = useRef(0);
  const localRecorders = useRef(new Map<string, LocalRecorder>());
  const selectedRoomRef = useRef<string | null>(initialRoomId);
  const joinedRef = useRef(false);
  const busyRef = useRef(false);
  const initialJoinAttempted = useRef(false);
  const selfRef = useRef<ApiClubParticipant | null>(null);
  const microphoneEnabledRef = useRef(false);
  const audioPlaybackEnabledRef = useRef(false);

  const clearPeerConnections = useCallback(() => {
    for (const entry of peerConnections.current.values()) {
      entry.connection.close();
    }
    peerConnections.current.clear();
  }, []);

  const stopLocalRecorders = useCallback(() => {
    for (const entry of localRecorders.current.values()) {
      if (entry.recorder.state !== "inactive") entry.recorder.stop();
    }
  }, []);

  const startLocalRecorder = useCallback((
    speakerId: string,
    speakerName: string,
    stream: MediaStream,
    sessionId: string
  ) => {
    if (!selectedRoomId || localRecorders.current.has(speakerId)) return;
    if (typeof MediaRecorder === "undefined") {
      setError("ضبط صدا در این مرورگر پشتیبانی نمی‌شود.");
      return;
    }
    const mimeType = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"]
      .find((candidate) => MediaRecorder.isTypeSupported(candidate));
    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    } catch (recorderError) {
      console.error("Creating a local club recorder failed:", recorderError);
      setError(errorMessage(recorderError, "ساخت ضبط‌کنندهٔ صدا ناموفق بود."));
      return;
    }
    const entry: LocalRecorder = {
      recorder,
      chunks: [],
      roomId: selectedRoomId,
      sessionId,
      speakerId,
      speakerName,
      roomTitle: room?.title ?? "جلسهٔ کلاب",
      startedAt: Date.now()
    };
    localRecorders.current.set(speakerId, entry);
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) entry.chunks.push(event.data);
    };
    recorder.onerror = (event) => {
      console.error("Recording a club speaker failed:", event);
      setError("ضبط صدای یکی از شرکت‌کنندگان با خطا مواجه شد.");
    };
    recorder.onstop = () => {
      localRecorders.current.delete(speakerId);
      const blob = new Blob(entry.chunks, { type: recorder.mimeType || "audio/webm" });
      if (!blob.size) return;
      void saveClubRecording({
        roomId: entry.roomId,
        sessionId: entry.sessionId,
        speakerId: entry.speakerId,
        speakerName: entry.speakerName,
        roomTitle: entry.roomTitle,
        mimeType: blob.type,
        blob,
        durationMs: Date.now() - entry.startedAt
      }).then(async () => {
        setSavedRecordings(await listClubRecordings(entry.roomId));
      }).catch((saveError: unknown) => {
        console.error("Saving a club recording to this device failed:", saveError);
        setError(errorMessage(saveError, "ذخیرهٔ ضبط در حافظهٔ دستگاه ناموفق بود."));
      });
    };
    recorder.start(1000);
  }, [room?.title, selectedRoomId]);

  const stopAudio = useCallback(() => {
    stopLocalRecorders();
    clearPeerConnections();
    setRemoteStreams({});
    audioPlaybackEnabledRef.current = false;
    setAudioPlaybackEnabled(false);
    setAudioConnectionIssue(false);
    setAudioProtocolIssue(false);
    localStream.current?.getTracks().forEach((track) => track.stop());
    localStream.current = null;
    microphoneEnabledRef.current = false;
    setMicrophoneEnabled(false);
  }, [clearPeerConnections, stopLocalRecorders]);

  const refreshRooms = useCallback(async () => {
    if (!apiConfigured) return;
    try {
      const [liveResponse, historyResponse] = await Promise.all([
        apiListLiveClubs(),
        apiListClubHistory()
      ]);
      setRooms(liveResponse.data);
      setHistoryRooms(historyResponse.data);
      setError(null);
    } catch (requestError) {
      console.error("Loading live clubs failed:", requestError);
      setError(errorMessage(requestError, "دریافت کلاب‌های زنده ناموفق بود."));
    } finally {
      setLoadingRooms(false);
    }
  }, [apiConfigured]);

  const clubImageKey = [...rooms, ...historyRooms]
    .filter((club) => club.cover_image_type)
    .map((club) => `${club.id}:${club.cover_image_type}`)
    .join("|");

  useEffect(() => {
    let active = true;
    const imageRoomIds = Array.from(new Set(clubImageKey.split("|")
      .filter(Boolean)
      .map((item) => item.split(":")[0])));
    const createdUrls: string[] = [];
    void Promise.all(imageRoomIds.map(async (roomId) => {
      try {
        const response = await apiGetClubImage(roomId);
        const url = URL.createObjectURL(response.blob);
        createdUrls.push(url);
        return [roomId, url] as const;
      } catch (imageError) {
        console.error("Loading a club cover image failed:", imageError);
        return null;
      }
    })).then((images) => {
      if (active) setRoomImageUrls(Object.fromEntries(images.filter(
        (image): image is readonly [string, string] => image !== null
      )));
      else createdUrls.forEach((url) => URL.revokeObjectURL(url));
    });
    return () => {
      active = false;
      createdUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [clubImageKey]);

  useEffect(() => {
    chatCursor.current = 0;
    reactionCursor.current = 0;
    setChatMessages([]);
    setLiveReactions([]);
    setRecordingSession(null);
    setRecordingConsents([]);
    if (!selectedRoomId) {
      setSavedRecordings([]);
      return;
    }
    let active = true;
    void listClubRecordings(selectedRoomId).then((items) => {
      if (active) setSavedRecordings(items);
    }).catch((storageError: unknown) => {
      console.error("Loading local club recordings failed:", storageError);
      if (active) setError(errorMessage(storageError, "خواندن ضبط‌های ذخیره‌شده ناموفق بود."));
    });
    return () => {
      active = false;
    };
  }, [selectedRoomId]);

  const loadClub = useCallback(async (roomId: string) => {
    const response = await apiGetClub(roomId);
    selfRef.current = response.data.self;
    if (response.data.self?.can_speak !== 1 && localStream.current) {
      localStream.current.getTracks().forEach((track) => track.stop());
      localStream.current = null;
      microphoneEnabledRef.current = false;
      setMicrophoneEnabled(false);
    }
    setRoom(response.data.room);
    setParticipants(response.data.participants);
    setSelf(response.data.self);
    return response.data;
  }, []);

  const joinClub = useCallback(async (roomId: string, token?: string | null) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    let joinedOnServer = false;
    try {
      await apiJoinClub(roomId, token ?? undefined);
      joinedOnServer = true;
      selectedRoomRef.current = roomId;
      setSelectedRoomId(roomId);
      joinedRef.current = true;
      setJoined(true);
      signalCursor.current = 0;
      const data = await loadClub(roomId);
      if (data.self?.removed_at) {
        joinedRef.current = false;
        stopAudio();
        setJoined(false);
        setError("دسترسی تو به این کلاب لغو شده است.");
        return;
      }
      if (token) {
        const url = new URL(window.location.href);
        if (url.searchParams.get("club") === roomId) {
          url.searchParams.delete("invite");
          window.history.replaceState(null, "", url);
        }
      }
    } catch (requestError) {
      console.error("Joining a club failed:", requestError);
      joinedRef.current = false;
      stopAudio();
      setJoined(false);
      if (joinedOnServer) {
        await apiLeaveClub(roomId).catch((leaveError: unknown) => {
          console.error("Cleaning up a failed club join failed:", leaveError);
        });
      }
      setError(errorMessage(requestError, "پیوستن به کلاب ناموفق بود."));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [loadClub, stopAudio]);

  useEffect(() => {
    void refreshRooms();
    const interval = window.setInterval(() => void refreshRooms(), 15_000);
    return () => window.clearInterval(interval);
  }, [refreshRooms]);

  useEffect(() => {
    if (!initialRoomId || initialJoinAttempted.current) return;
    initialJoinAttempted.current = true;
    void joinClub(initialRoomId, initialInviteToken);
  }, [initialInviteToken, initialRoomId, joinClub]);

  useEffect(() => {
    if (!selectedRoomId) {
      return;
    }
    let active = true;
    let loading = false;
    let lastHeartbeat = 0;
    const roomId = selectedRoomId;

    const refresh = async () => {
      if (loading) return;
      loading = true;
      try {
        const data = await loadClub(roomId);
        if (!active) return;
        if (data.self?.removed_at) {
          joinedRef.current = false;
          stopAudio();
          setJoined(false);
          setError("مشاور دسترسی تو را از این کلاب لغو کرده است.");
          return;
        }
        if (data.room.status !== "live") {
          joinedRef.current = false;
          stopAudio();
          setJoined(false);
          setError("این جلسه به پایان رسیده است.");
          return;
        }
        if (!joinedRef.current) return;
        if (Date.now() - lastHeartbeat > 10_000) {
          await apiClubHeartbeat(roomId);
          lastHeartbeat = Date.now();
        }
        const response = await apiListClubSignals(roomId, signalCursor.current);
        for (const signal of response.data.signals) {
          const entry = peerConnections.current.get(signal.fromUserId);
          if (!entry) break;
          if (entry.connection.signalingState === "closed") {
            signalCursor.current = signal.id;
            continue;
          }
          const canSend = selfRef.current?.can_speak === 1 && microphoneEnabledRef.current;
          const localTrack = localStream.current?.getAudioTracks()[0] ?? null;
          try {
            await applySignal(roomId, signal, entry, canSend, localTrack);
          } catch (signalError) {
            console.error("Processing a club audio signal failed:", signalError);
            signalCursor.current = signal.id;
            const isMLineMismatch = signal.type === "offer" &&
              errorMessage(signalError, "").toLowerCase().includes("order of m-lines");
            if (isMLineMismatch) {
              entry.connection.close();
              setAudioProtocolIssue(true);
              setError("ترتیب کانال‌های صوتی ناسازگار است؛ هر دو نفر از جلسه خارج شوید و دوباره بپیوندید.");
              continue;
            }
            setError(errorMessage(signalError, "اتصال صوتی این شرکت‌کننده برقرار نشد."));
            continue;
          }
          signalCursor.current = signal.id;
        }
      } catch (requestError) {
        if (!active) return;
        console.error("Refreshing a club session failed:", requestError);
        setError(errorMessage(requestError, "به‌روزرسانی وضعیت کلاب ناموفق بود."));
      } finally {
        loading = false;
      }
    };

    void refresh();
    const interval = window.setInterval(() => void refresh(), 5_000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [loadClub, selectedRoomId, joined, stopAudio]);

  useEffect(() => {
    if (!joined || !selectedRoomId) return;
    let active = true;
    let loading = false;
    const roomId = selectedRoomId;
    const refreshRoomFeatures = async () => {
      if (loading) return;
      loading = true;
      try {
        const [chatResponse, reactionResponse, recordingResponse] = await Promise.all([
          apiListClubChat(roomId, chatCursor.current),
          apiListClubReactions(roomId, reactionCursor.current),
          apiGetClubRecording(roomId)
        ]);
        if (!active) return;
        if (chatResponse.data.messages.length) {
          const messages = chatResponse.data.messages;
          chatCursor.current = Math.max(chatCursor.current, messages[messages.length - 1].id);
          setChatMessages((current) => [...current, ...messages]);
        }
        if (reactionResponse.data.reactions.length) {
          const incoming = reactionResponse.data.reactions;
          reactionCursor.current = Math.max(reactionCursor.current, incoming[incoming.length - 1].id);
          setLiveReactions((current) => [...current, ...incoming].filter((reaction) =>
            Date.now() - Date.parse(reaction.created_at) < 10_000
          ).slice(-30));
        }
        setRecordingSession(recordingResponse.data.session);
        setRecordingConsents(recordingResponse.data.consents);
      } catch (requestError) {
        if (!active) return;
        console.error("Refreshing club chat, reactions, or recording state failed:", requestError);
        setError(errorMessage(requestError, "به‌روزرسانی گفت‌وگوی کلاب ناموفق بود."));
      } finally {
        loading = false;
      }
    };
    void refreshRoomFeatures();
    const interval = window.setInterval(() => void refreshRoomFeatures(), 2_000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [joined, selectedRoomId]);

  useEffect(() => {
    if (
      !joined ||
      !selectedRoomId ||
      recordingSession?.status !== "recording" ||
      recordingSession.started_by !== profile.id
    ) {
      stopLocalRecorders();
      return;
    }
    const activeSpeakerIds = new Set([
      ...(localStream.current ? [profile.id] : []),
      ...Object.keys(remoteStreams)
    ]);
    for (const [speakerId, entry] of localRecorders.current) {
      if (entry.sessionId !== recordingSession.id || !activeSpeakerIds.has(speakerId)) {
        if (entry.recorder.state !== "inactive") entry.recorder.stop();
      }
    }
    if (localStream.current) {
      startLocalRecorder(profile.id, profile.name, localStream.current, recordingSession.id);
    }
    for (const [speakerId, stream] of Object.entries(remoteStreams)) {
      const speaker = participants.find((item) => item.user_id === speakerId);
      if (speaker) startLocalRecorder(speakerId, speaker.display_name, stream, recordingSession.id);
    }
  }, [
    joined,
    microphoneEnabled,
    participants,
    profile.id,
    profile.name,
    recordingSession,
    remoteStreams,
    selectedRoomId,
    startLocalRecorder,
    stopLocalRecorders
  ]);

  useEffect(() => {
    if (!joined || !selectedRoomId || room?.status !== "live" || !self) return;
    const activePeerIds = new Set(participants
      .filter((participant) => participant.user_id !== profile.id)
      .map((participant) => participant.user_id));

    for (const [peerId, entry] of peerConnections.current) {
      if (!activePeerIds.has(peerId)) {
        entry.connection.close();
        peerConnections.current.delete(peerId);
        setRemoteStreams((streams) => {
          const next = { ...streams };
          delete next[peerId];
          return next;
        });
      }
    }

    const localCanSpeak = self.can_speak === 1 && microphoneEnabled;
    for (const participant of participants) {
      const peerId = participant.user_id;
      if (peerId === profile.id) continue;
      let entry = peerConnections.current.get(peerId);
      const isInitiator = profile.id.localeCompare(peerId) < 0;

      const sendOffer = async (target: string, peer: PeerConnectionEntry) => {
        if (peer.connection.signalingState !== "stable") {
          return;
        }
        try {
          const offer = await peer.connection.createOffer();
          await peer.connection.setLocalDescription(offer);
          const localDescription = peer.connection.localDescription;
          if (localDescription?.sdp) {
            await apiSendClubSignal(selectedRoomId, target, "offer", {
              type: localDescription.type,
              sdp: localDescription.sdp
            });
          }
        } catch (requestError) {
          console.error("Creating a club audio offer failed:", requestError);
          setError(errorMessage(requestError, "برقراری صدای کلاب ناموفق بود."));
        }
      };

      let isNewConnection = false;
      if (!entry) {
        isNewConnection = true;
        const connection = new RTCPeerConnection({
          iceServers: [{ urls: "stun:stun.l.google.com:19302" }]
        });
        const audioTransceiver = connection.addTransceiver("audio", {
          direction: "sendrecv"
        });
        entry = {
          connection,
          audioTransceiver,
          permissionSignature: "",
          pendingCandidates: []
        };
        peerConnections.current.set(peerId, entry);
        connection.onicecandidate = (event) => {
          if (!event.candidate) return;
          const candidate = event.candidate.toJSON();
          void apiSendClubSignal(selectedRoomId, peerId, "candidate", {
            candidate: candidate.candidate,
            sdpMid: candidate.sdpMid,
            sdpMLineIndex: candidate.sdpMLineIndex,
            usernameFragment: candidate.usernameFragment
          }).catch((requestError: unknown) => {
            console.error("Sending a club ICE candidate failed:", requestError);
          });
        };
        connection.ontrack = (event) => {
          const stream = event.streams[0] ?? new MediaStream([event.track]);
          setRemoteStreams((current) => ({ ...current, [peerId]: stream }));
        };
        connection.oniceconnectionstatechange = () => {
          const state = connection.iceConnectionState;
          setAudioConnectionIssue(state === "failed" || state === "disconnected");
          if (state === "connected" || state === "completed") setAudioProtocolIssue(false);
        };
      }

      const signature = localCanSpeak ? "1" : "0";
      if (entry.permissionSignature === signature) continue;
      entry.permissionSignature = signature;
      const track = localCanSpeak ? localStream.current?.getAudioTracks()[0] ?? null : null;
      void entry.audioTransceiver.sender.replaceTrack(track).then(() => {
        if (isNewConnection && isInitiator) void sendOffer(peerId, entry);
      }).catch((requestError: unknown) => {
        console.error("Updating the club microphone track failed:", requestError);
        setError(errorMessage(requestError, "به‌روزرسانی میکروفون ناموفق بود."));
      });
    }
  }, [joined, microphoneEnabled, participants, profile.id, room?.status, selectedRoomId, self]);

  useEffect(() => () => {
    localStream.current?.getTracks().forEach((track) => track.stop());
    clearPeerConnections();
    const roomId = selectedRoomRef.current;
    if (joinedRef.current && roomId) {
      void apiLeaveClub(roomId).catch((requestError: unknown) => {
        console.error("Leaving the club during navigation failed:", requestError);
      });
    }
  }, [clearPeerConnections]);

  const openRoom = async (roomId: string) => {
    setError(null);
    setSelectedRoomId(roomId);
    selectedRoomRef.current = roomId;
    setInviteToken(null);
    setShareUrl("");
    signalCursor.current = 0;
    try {
      const data = await loadClub(roomId);
      if (data.self && !data.self.left_at && !data.self.removed_at) {
        joinedRef.current = true;
        setJoined(true);
      } else {
        joinedRef.current = false;
        stopAudio();
        setJoined(false);
      }
    } catch (requestError) {
      console.error("Opening a club failed:", requestError);
      setError(errorMessage(requestError, "باز کردن کلاب ناموفق بود."));
    }
  };

  const createRoom = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busyRef.current || !title.trim()) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      const response = await apiCreateClub(title.trim(), description.trim());
      const { room: createdRoom, participants: members, inviteToken: token } = response.data;
      setRoom(createdRoom);
      setParticipants(members);
      const hostParticipant = members.find((participant) => participant.user_id === profile.id) ?? null;
      selfRef.current = hostParticipant;
      setSelf(hostParticipant);
      setSelectedRoomId(createdRoom.id);
      selectedRoomRef.current = createdRoom.id;
      joinedRef.current = true;
      setJoined(true);
      setInviteToken(token);
      setShareUrl(makeInviteUrl(createdRoom.id, token));
      signalCursor.current = 0;
      setTitle("");
      setDescription("");
      void refreshRooms();
    } catch (requestError) {
      console.error("Creating a club failed:", requestError);
      setError(errorMessage(requestError, "ساخت کلاب ناموفق بود."));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const sendChatMessage = async (body: string) => {
    if (!selectedRoomId || !body.trim()) return;
    try {
      const response = await apiSendClubChat(selectedRoomId, body.trim());
      chatCursor.current = Math.max(chatCursor.current, response.data.id);
      setChatMessages((current) => [...current, response.data]);
      setChatDraft("");
      setEmojiPickerOpen(false);
    } catch (requestError) {
      console.error("Sending a club chat message failed:", requestError);
      setError(errorMessage(requestError, "ارسال پیام کلاب ناموفق بود."));
    }
  };

  const sendLiveReaction = async (emoji: typeof LIVE_REACTIONS[number]) => {
    if (!selectedRoomId) return;
    try {
      const response = await apiSendClubReaction(selectedRoomId, emoji);
      reactionCursor.current = Math.max(reactionCursor.current, response.data.id);
      setLiveReactions((current) => [...current, {
        id: response.data.id,
        user_id: profile.id,
        display_name: profile.name,
        emoji,
        created_at: new Date().toISOString()
      }].slice(-30));
    } catch (requestError) {
      console.error("Sending a club reaction failed:", requestError);
      setError(errorMessage(requestError, "ارسال واکنش ناموفق بود."));
    }
  };

  const uploadRoomImage = async (file: File | undefined) => {
    if (!selectedRoomId || !file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setError("تصویر باید JPEG، PNG یا WebP و حداکثر ۵ مگابایت باشد.");
      return;
    }
    setUploadingImage(true);
    try {
      await apiUploadClubImage(selectedRoomId, file);
      await Promise.all([loadClub(selectedRoomId), refreshRooms()]);
      setError(null);
    } catch (requestError) {
      console.error("Uploading a club cover failed:", requestError);
      setError(errorMessage(requestError, "بارگذاری تصویر کلاب ناموفق بود."));
    } finally {
      setUploadingImage(false);
    }
  };

  const requestRecording = async () => {
    if (!selectedRoomId) return;
    try {
      await apiStartClubRecording(selectedRoomId);
      const response = await apiGetClubRecording(selectedRoomId);
      setRecordingSession(response.data.session);
      setRecordingConsents(response.data.consents);
      setError(null);
    } catch (requestError) {
      console.error("Requesting a club recording failed:", requestError);
      setError(errorMessage(requestError, "درخواست ضبط جلسه ناموفق بود."));
    }
  };

  const respondToRecording = async (accepted: boolean) => {
    if (!selectedRoomId || !recordingSession) return;
    try {
      await apiRespondClubRecordingConsent(selectedRoomId, recordingSession.id, accepted);
      const response = await apiGetClubRecording(selectedRoomId);
      setRecordingSession(response.data.session);
      setRecordingConsents(response.data.consents);
      setError(null);
    } catch (requestError) {
      console.error("Responding to the club recording consent failed:", requestError);
      setError(errorMessage(requestError, "ثبت رضایت ضبط ناموفق بود."));
    }
  };

  const finishRecording = async () => {
    if (!selectedRoomId || !recordingSession) return;
    try {
      await apiEndClubRecording(selectedRoomId, recordingSession.id);
      setRecordingSession((current) => current ? {
        ...current,
        status: current.status === "pending" ? "cancelled" : "ended",
        ended_at: new Date().toISOString()
      } : current);
      stopLocalRecorders();
      setError(null);
    } catch (requestError) {
      console.error("Ending the club recording failed:", requestError);
      setError(errorMessage(requestError, "پایان ضبط ناموفق بود."));
    }
  };

  const downloadRecording = (recording: ClubRecordingRecord) => {
    const url = URL.createObjectURL(recording.blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    const extension = recording.mimeType.includes("mp4") ? "mp4" : "webm";
    const safeName = (value: string) => value.replace(/[\\/:*?"<>|]/g, "-").slice(0, 80);
    anchor.download = `${safeName(recording.roomTitle)}-${safeName(recording.speakerName)}-${new Date(recording.createdAt).toISOString().replace(/[:.]/g, "-")}.${extension}`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const removeRecording = async (recording: ClubRecordingRecord) => {
    try {
      await deleteClubRecording(recording.id);
      setSavedRecordings(await listClubRecordings(recording.roomId));
    } catch (storageError) {
      console.error("Deleting a local club recording failed:", storageError);
      setError(errorMessage(storageError, "حذف ضبط از حافظهٔ دستگاه ناموفق بود."));
    }
  };

  const toggleMicrophone = async () => {
    if (microphoneEnabled) {
      localStream.current?.getTracks().forEach((track) => track.stop());
      localStream.current = null;
      microphoneEnabledRef.current = false;
      setMicrophoneEnabled(false);
      return;
    }
    if (self?.can_speak !== 1) {
      setError("برای صحبت کردن باید مشاور اجازه بدهد.");
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("مرورگر یا اتصال فعلی امکان دسترسی به میکروفون را ندارد.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      if (!joinedRef.current || selfRef.current?.can_speak !== 1) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      localStream.current = stream;
      microphoneEnabledRef.current = true;
      setMicrophoneEnabled(true);
      setError(null);
    } catch (requestError) {
      console.error("Accessing the club microphone failed:", requestError);
      setError(errorMessage(requestError, "دسترسی به میکروفون ناموفق بود."));
    }
  };

  const leaveRoom = async () => {
    if (!selectedRoomId || busyRef.current) return false;
    busyRef.current = true;
    setBusy(true);
    joinedRef.current = false;
    try {
      if (room?.host_user_id === profile.id) {
        await apiEndClub(selectedRoomId);
      } else {
        await apiLeaveClub(selectedRoomId);
      }
      setJoined(false);
      stopAudio();
      setSelf(null);
      selfRef.current = null;
      if (room?.host_user_id === profile.id) {
        setRoom((current) => current ? {
          ...current,
          status: "ended",
          ended_at: new Date().toISOString()
        } : current);
      }
      void refreshRooms();
      return true;
    } catch (requestError) {
      joinedRef.current = true;
      console.error("Leaving the club failed:", requestError);
      setError(errorMessage(requestError, "خروج از کلاب ناموفق بود."));
      return false;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const requestToSpeak = async () => {
    if (!selectedRoomId || !self) return;
    try {
      await apiRequestClubToSpeak(selectedRoomId, self.speaking_requested !== 1);
      await loadClub(selectedRoomId);
    } catch (requestError) {
      console.error("Requesting to speak failed:", requestError);
      setError(errorMessage(requestError, "درخواست صحبت ثبت نشد."));
    }
  };

  const moderateSpeaker = async (participant: ApiClubParticipant, allowed: boolean) => {
    if (!selectedRoomId) return;
    try {
      await apiSetClubSpeaker(selectedRoomId, participant.user_id, allowed);
      await loadClub(selectedRoomId);
    } catch (requestError) {
      console.error("Moderating a club speaker failed:", requestError);
      setError(errorMessage(requestError, "تغییر اجازهٔ صحبت ناموفق بود."));
    }
  };

  const removeParticipant = async (participant: ApiClubParticipant) => {
    if (!selectedRoomId || !window.confirm(`آیا ${participant.display_name} از کلاب حذف شود؟`)) return;
    try {
      await apiRemoveClubParticipant(selectedRoomId, participant.user_id);
      await loadClub(selectedRoomId);
    } catch (requestError) {
      console.error("Removing a club participant failed:", requestError);
      setError(errorMessage(requestError, "حذف شرکت‌کننده ناموفق بود."));
    }
  };

  const shareInvite = async () => {
    if (!selectedRoomId) return;
    try {
      let token = inviteToken;
      if (!token) {
        const response = await apiCreateClubInvite(selectedRoomId);
        token = response.data.inviteToken;
        setInviteToken(token);
      }
      const url = makeInviteUrl(selectedRoomId, token);
      setShareUrl(url);
      await navigator.clipboard.writeText(url);
      setError(null);
    } catch (requestError) {
      console.error("Creating or copying a club invite failed:", requestError);
      setError(errorMessage(requestError, "ساخت یا کپی لینک دعوت ناموفق بود."));
    }
  };

  const enableRemoteAudio = async () => {
    audioPlaybackEnabledRef.current = true;
    try {
      await Promise.all(Array.from(audioElements.current.values(), (element) => element.play()));
      setAudioPlaybackEnabled(true);
      setError(null);
    } catch (playError) {
      audioPlaybackEnabledRef.current = false;
      setAudioPlaybackEnabled(false);
      console.error("Enabling remote club audio failed:", playError);
      setError(errorMessage(playError, "پخش صدای جلسه ممکن نشد؛ اجازهٔ پخش صدا را در مرورگر بررسی کن."));
    }
  };

  const revokeInvite = async () => {
    if (!selectedRoomId) return;
    try {
      await apiRevokeClubInvite(selectedRoomId);
      setInviteToken(null);
      setShareUrl("");
      setError(null);
    } catch (requestError) {
      console.error("Revoking a club invite failed:", requestError);
      setError(errorMessage(requestError, "لغو لینک دعوت ناموفق بود."));
    }
  };

  const backToList = async () => {
    if (joined && !await leaveRoom()) return;
    setSelectedRoomId(null);
    selectedRoomRef.current = null;
    setRoom(null);
    setParticipants([]);
    setSelf(null);
    selfRef.current = null;
    setInviteToken(null);
    setShareUrl("");
    setError(null);
  };

  const isHost = room?.host_user_id === profile.id;

  useEffect(() => {
    onSessionActiveChange?.(Boolean(joined && room?.status === "live"));
  }, [joined, onSessionActiveChange, room?.status]);

  return (
    <main className={styles.root} dir="rtl">
      <header className={styles.header}>
        <div className={styles.brandIcon}><Radio size={22} /></div>
        <div>
          <span className={styles.eyebrow}>جلسه‌های صوتی زنده</span>
          <h1>کلاب</h1>
          <p>گوش بده، درخواست صحبت بده و در جلسه‌های مشاوران شرکت کن.</p>
        </div>
        <button type="button" className={styles.refreshButton} onClick={() => void refreshRooms()} disabled={loadingRooms}>
          <RefreshCw size={16} /> به‌روزرسانی
        </button>
      </header>

      {error && <p className={styles.error} role="alert">{error}</p>}

      {selectedRoomId ? (
        <section className={styles.roomPanel} aria-labelledby="club-room-title">
          <div className={styles.ambientBackdrop} aria-hidden="true">
            <i /><i /><i />
          </div>
          <div className={styles.roomToolbar}>
            <button type="button" className={styles.backButton} onClick={() => void backToList()}>
              <DoorOpen size={16} /> بازگشت به کلاب‌ها
            </button>
            {room?.status === "live" && joined && (
              <button type="button" className={styles.endButton} onClick={() => void leaveRoom()} disabled={busy}>
                {isHost ? <X size={16} /> : <DoorOpen size={16} />}
                {isHost ? "پایان جلسه" : "خروج از جلسه"}
              </button>
            )}
          </div>

          {!room ? (
            <div className={styles.loading}>در حال بارگذاری جلسه…</div>
          ) : (
            <>
              <div className={styles.roomHeading}>
                {roomImageUrls[room.id] && (
                  <img className={styles.roomCover} src={roomImageUrls[room.id]} alt={`تصویر ${room.title}`} />
                )}
                <span className={room.status === "live" ? styles.liveBadge : styles.endedBadge}>
                  {room.status === "live" ? <><i /> زنده</> : "پایان‌یافته"}
                </span>
                <h2 id="club-room-title">{room.title}</h2>
                {room.description && <p>{room.description}</p>}
                <small>برگزارکننده: {room.host_name}</small>
              </div>

              {room.status === "live" && !joined && (
                <button type="button" className={styles.joinButton} onClick={() => void joinClub(room.id)} disabled={busy}>
                  <Headphones size={18} /> {busy ? "در حال اتصال…" : "پیوستن و گوش دادن"}
                </button>
              )}

              {joined && room.status === "live" && (
                <>
                  {isHost && (
                    <section className={styles.invitePanel} aria-label="لینک دعوت کلاب">
                      <div>
                        <strong><Link2 size={16} /> لینک اشتراک جلسه</strong>
                        <small>هر کاربر واردشده می‌تواند با این لینک به کلاب بپیوندد.</small>
                      </div>
                      <div className={styles.inviteActions}>
                        <button type="button" onClick={() => void shareInvite()}><Copy size={15} /> کپی لینک</button>
                        {inviteToken && <button type="button" className={styles.revokeButton} onClick={() => void revokeInvite()}><X size={15} /> لغو لینک</button>}
                      </div>
                      {shareUrl && <input aria-label="لینک دعوت" readOnly value={shareUrl} dir="ltr" onFocus={(event) => event.currentTarget.select()} />}
                      <label className={styles.imageUpload}>
                        <ImagePlus size={15} />
                        {uploadingImage ? "در حال بارگذاری تصویر…" : "افزودن تصویر جلسه"}
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          disabled={uploadingImage}
                          onChange={(event) => {
                            void uploadRoomImage(event.currentTarget.files?.[0]);
                            event.currentTarget.value = "";
                          }}
                        />
                      </label>
                    </section>
                  )}

                  <div className={styles.joinedStatus}>
                    <Headphones size={17} />
                    <span>به‌صورت شنونده وارد شدی. برای صحبت اجازه بگیر.</span>
                    <button type="button" className={styles.audioButton} onClick={() => void enableRemoteAudio()}>
                      <Volume2 size={16} />
                      {audioPlaybackEnabled ? "صدای دریافتی فعال است" : "فعال‌کردن صدای دریافتی"}
                    </button>
                    {audioProtocolIssue ? (
                      <span className={styles.audioWarning} role="status">
                        مذاکرهٔ صوتی قدیمی است؛ هر دو نفر خارج شوید و دوباره وارد کلاب شوید.
                      </span>
                    ) : audioConnectionIssue ? (
                      <span className={styles.audioWarning} role="status">
                        اتصال صوتی برقرار نشد؛ شبکه ممکن است به TURN نیاز داشته باشد.
                      </span>
                    ) : null}
                    {self?.can_speak === 1 ? (
                      <button
                        type="button"
                        className={microphoneEnabled ? styles.micEnabled : styles.micButton}
                        onClick={() => void toggleMicrophone()}
                      >
                        {microphoneEnabled ? <MicOff size={16} /> : <Mic size={16} />}
                        {microphoneEnabled ? "خاموش‌کردن میکروفون" : "روشن‌کردن میکروفون"}
                      </button>
                    ) : !isHost ? (
                      <button type="button" className={styles.requestButton} onClick={() => void requestToSpeak()}>
                        {self?.speaking_requested === 1 ? <><Check size={15} /> لغو درخواست</> : <><Mic size={15} /> درخواست صحبت</>}
                      </button>
                    ) : null}
                  </div>

                  <section className={styles.reactionBar} aria-label="واکنش‌های لحظه‌ای">
                    <span>واکنش سریع</span>
                    {LIVE_REACTIONS.map((emoji) => (
                      <button key={emoji} type="button" onClick={() => void sendLiveReaction(emoji)} aria-label={`ارسال واکنش ${emoji}`}>
                        {emoji}
                      </button>
                    ))}
                  </section>
                  <div className={styles.reactionOverlay} aria-live="polite" aria-label="واکنش‌های شرکت‌کنندگان">
                    {liveReactions.slice(-12).map((reaction) => (
                      <span className={styles.floatingReaction} key={reaction.id} title={reaction.display_name}>
                        {reaction.emoji}
                      </span>
                    ))}
                  </div>

                  <section className={styles.recordingPanel} aria-label="ضبط محلی جلسه">
                    <div className={styles.recordingHeader}>
                      <div>
                        <strong><AudioLines size={16} /> ضبط صدا در دستگاه میزبان</strong>
                        <small>فایل‌ها فقط روی دستگاه برگزارکننده ذخیره می‌شوند؛ ضبط بعد از رضایت همه آغاز می‌شود.</small>
                      </div>
                      {isHost && (!recordingSession || !["pending", "recording"].includes(recordingSession.status)) && (
                        <button type="button" onClick={() => void requestRecording()}>
                          <Radio size={15} /> درخواست ضبط
                        </button>
                      )}
                      {isHost && recordingSession && ["pending", "recording"].includes(recordingSession.status) && (
                        <button type="button" className={styles.stopRecording} onClick={() => void finishRecording()}>
                          <CircleStop size={15} /> {recordingSession.status === "recording" ? "پایان ضبط" : "لغو درخواست"}
                        </button>
                      )}
                    </div>
                    {recordingSession?.status === "pending" && (
                      <div className={styles.consentPanel}>
                        <span>میزبان درخواست ضبط صدا داده است. با پذیرش، صدای تو در فایل محلی میزبان ذخیره می‌شود.</span>
                        {recordingConsents.find((consent) => consent.user_id === profile.id)?.status === "pending" ? (
                          <div>
                            <button type="button" onClick={() => void respondToRecording(true)}><CheckCheck size={14} /> می‌پذیرم</button>
                            <button type="button" className={styles.stopRecording} onClick={() => void respondToRecording(false)}><X size={14} /> نمی‌پذیرم</button>
                          </div>
                        ) : (
                          <strong>پاسخ تو ثبت شده؛ شروع ضبط منتظر پاسخ دیگران است.</strong>
                        )}
                      </div>
                    )}
                    {recordingSession?.status === "recording" && (
                      <div className={styles.recordingLive}>
                        <i /> ضبط فعال است
                        {recordingConsents.map((consent) => (
                          <small key={consent.user_id}>{consent.display_name}: رضایت داده</small>
                        ))}
                      </div>
                    )}
                    {recordingSession?.status === "declined" && (
                      <p className={styles.audioWarning}>یکی از شرکت‌کنندگان رضایت نداد؛ ضبط انجام نشد.</p>
                    )}
                    {savedRecordings.length > 0 && (
                      <div className={styles.savedRecordings}>
                        <strong>ضبط‌های محلی این جلسه</strong>
                        {savedRecordings.map((recording) => (
                          <article key={recording.id}>
                            <span>{recording.speakerName} · {Math.max(1, Math.round(recording.durationMs / 1000)).toLocaleString("fa-IR")} ثانیه</span>
                            <button type="button" onClick={() => downloadRecording(recording)} aria-label={`دانلود صدای ${recording.speakerName}`}><Download size={15} /></button>
                            <button type="button" onClick={() => void removeRecording(recording)} aria-label={`حذف صدای ${recording.speakerName}`}><Trash2 size={15} /></button>
                          </article>
                        ))}
                      </div>
                    )}
                  </section>

                  <section className={styles.chatPanel} aria-label="گفت‌وگوی کلاب">
                    <header>
                      <h3><Smile size={17} /> گفت‌وگوی هم‌زمان</h3>
                      <span>{chatMessages.length.toLocaleString("fa-IR")} پیام</span>
                    </header>
                    <div className={styles.chatMessages} aria-live="polite">
                      {chatMessages.map((message) => {
                        const emoji = CHAT_EMOJIS.find((item) => item.emoji === message.body.trim());
                        return (
                          <article className={styles.chatMessage} key={message.id}>
                            <strong>{message.sender_name}</strong>
                            <span data-emoji-motion={emoji?.motion}>{message.body}</span>
                            <time>{new Date(message.created_at).toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" })}</time>
                          </article>
                        );
                      })}
                      {!chatMessages.length && <p className={styles.chatEmpty}>گفت‌وگو را با یک پیام شروع کن.</p>}
                    </div>
                    <form className={styles.chatComposer} onSubmit={(event) => {
                      event.preventDefault();
                      void sendChatMessage(chatDraft);
                    }}>
                      <div className={styles.emojiAnchor}>
                        <button type="button" aria-label="بازکردن بانک ایموجی" aria-expanded={emojiPickerOpen} onClick={() => setEmojiPickerOpen((open) => !open)}>
                          <Smile size={18} />
                        </button>
                        {emojiPickerOpen && (
                          <div className={styles.emojiPicker} aria-label="بانک ایموجی">
                            {CHAT_EMOJIS.map((item) => (
                              <button
                                type="button"
                                key={item.emoji}
                                data-motion={item.motion}
                                aria-label={item.label}
                                title={item.label}
                                onClick={() => void sendChatMessage(item.emoji)}
                              >
                                {item.emoji}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                      <input value={chatDraft} onChange={(event) => setChatDraft(event.target.value)} maxLength={1200} placeholder="پیامت را بنویس…" aria-label="پیام کلاب" />
                      <button type="submit" disabled={!chatDraft.trim()} aria-label="ارسال پیام"><Send size={17} /></button>
                    </form>
                  </section>

                  <section className={styles.participantSection} aria-label="شرکت‌کنندگان">
                    <header>
                      <h3><UsersRound size={17} /> شرکت‌کنندگان</h3>
                      <span>{participants.length.toLocaleString("fa-IR")} / ۱۲</span>
                    </header>
                    <div className={styles.participantList}>
                      {participants.map((participant) => {
                        const participantIsHost = participant.user_id === room.host_user_id;
                        const isSpeaking = participant.can_speak === 1;
                        return (
                          <article className={styles.participant} key={participant.user_id}>
                            <span className={isSpeaking ? styles.avatarSpeaker : styles.avatar}>
                              {participantIsHost ? <ShieldCheck size={17} /> : <UsersRound size={17} />}
                            </span>
                            <span className={styles.participantName}>
                              <strong>{participant.display_name}{participant.user_id === profile.id ? " (تو)" : ""}</strong>
                              <small>
                                {participantIsHost ? "میزبان" : participant.community_role === "advisor" ? "مشاور" : "محصل"}
                                {" · "}
                                {isSpeaking ? "اجازهٔ صحبت دارد" : "شنونده"}
                                {participant.speaking_requested === 1 ? " · درخواست صحبت" : ""}
                              </small>
                            </span>
                            {participant.user_id === profile.id && microphoneEnabled && <AudioLines className={styles.audioActive} size={17} aria-label="میکروفون روشن" />}
                            {isHost && !participantIsHost && (
                              <span className={styles.moderationActions}>
                                <button
                                  type="button"
                                  onClick={() => void moderateSpeaker(participant, !isSpeaking)}
                                  aria-label={isSpeaking ? `گرفتن اجازه صحبت از ${participant.display_name}` : `اجازه صحبت به ${participant.display_name}`}
                                  title={isSpeaking ? "گرفتن اجازه صحبت" : "اجازه صحبت"}
                                >
                                  {isSpeaking ? <MicOff size={15} /> : <Mic size={15} />}
                                </button>
                                <button
                                  type="button"
                                  className={styles.removeButton}
                                  onClick={() => void removeParticipant(participant)}
                                  aria-label={`حذف ${participant.display_name} از کلاب`}
                                  title="حذف از جلسه"
                                >
                                  <UserMinus size={15} />
                                </button>
                              </span>
                            )}
                          </article>
                        );
                      })}
                    </div>
                    <div className={styles.remoteAudio} aria-label="صدای شرکت‌کنندگان">
                      {Object.entries(remoteStreams).map(([userId, stream]) => (
                        <audio
                          key={userId}
                          autoPlay
                          playsInline
                          ref={(element) => {
                            if (!element) {
                              audioElements.current.delete(userId);
                              return;
                            }
                            audioElements.current.set(userId, element);
                            if (element.srcObject !== stream) {
                              element.srcObject = stream;
                            }
                            void element.play().then(() => {
                              audioPlaybackEnabledRef.current = true;
                              setAudioPlaybackEnabled(true);
                            }).catch((playError: unknown) => {
                              console.error("Playing remote club audio failed:", playError);
                            });
                          }}
                        />
                      ))}
                    </div>
                  </section>
                </>
              )}
              {room.status === "ended" && savedRecordings.length > 0 && (
                <section className={styles.savedRecordings} aria-label="ضبط‌های محلی ذخیره‌شده">
                  <strong>ضبط‌های ذخیره‌شده در این دستگاه</strong>
                  {savedRecordings.map((recording) => (
                    <article key={recording.id}>
                      <span>{recording.speakerName} · {Math.max(1, Math.round(recording.durationMs / 1000)).toLocaleString("fa-IR")} ثانیه</span>
                      <button type="button" onClick={() => downloadRecording(recording)} aria-label={`دانلود صدای ${recording.speakerName}`}><Download size={15} /></button>
                      <button type="button" onClick={() => void removeRecording(recording)} aria-label={`حذف صدای ${recording.speakerName}`}><Trash2 size={15} /></button>
                    </article>
                  ))}
                </section>
              )}
            </>
          )}
        </section>
      ) : (
        <div className={styles.dashboard}>
          <section className={styles.liveSection} aria-labelledby="live-clubs-title">
            <header className={styles.sectionHeader}>
              <div>
                <span className={styles.sectionIcon}><AudioLines size={17} /></span>
                <div>
                  <h2 id="live-clubs-title">جلسه‌های در حال برگزاری</h2>
                  <p>برای پیوستن به جلسه، روی آن بزن.</p>
                </div>
              </div>
              <span className={styles.count}>{rooms.length.toLocaleString("fa-IR")}</span>
            </header>
            {loadingRooms ? (
              <div className={styles.loading}>در حال دریافت کلاب‌ها…</div>
            ) : rooms.length ? (
              <div className={styles.roomList}>
                {rooms.map((liveRoom) => (
                  <button type="button" className={styles.roomCard} key={liveRoom.id} onClick={() => void openRoom(liveRoom.id)}>
                    <span className={styles.roomLiveIcon}><Radio size={19} /></span>
                    <span className={styles.roomCardInfo}>
                      <strong>{liveRoom.title}</strong>
                      <small>با {liveRoom.host_name}</small>
                      {liveRoom.description && <small className={styles.roomDescription}>{liveRoom.description}</small>}
                    </span>
                    <span className={styles.roomCount}><UsersRound size={14} /> {liveRoom.participant_count?.toLocaleString("fa-IR") ?? "۰"}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className={styles.emptyState}>
                <Headphones size={27} />
                <strong>فعلاً کلابی زنده نیست</strong>
                <span>وقتی مشاوری جلسه‌ای را آغاز کند، اینجا نمایش داده می‌شود.</span>
              </div>
            )}
          </section>

          <section className={styles.historySection} aria-labelledby="club-history-title">
            <header className={styles.sectionHeader}>
              <div>
                <span className={styles.sectionIcon}><Check size={17} /></span>
                <div>
                  <h2 id="club-history-title">تاریخچهٔ جلسه‌ها</h2>
                  <p>عنوان، توضیح، تصویر و زمان جلسه‌های قبلی.</p>
                </div>
              </div>
              <span className={styles.count}>{historyRooms.length.toLocaleString("fa-IR")}</span>
            </header>
            {historyRooms.length ? (
              <div className={styles.historyList}>
                {historyRooms.map((pastRoom) => (
                  <button type="button" className={styles.historyCard} key={pastRoom.id} onClick={() => void openRoom(pastRoom.id)}>
                    {roomImageUrls[pastRoom.id]
                      ? <img src={roomImageUrls[pastRoom.id]} alt="" />
                      : <span className={styles.historyPlaceholder}><Radio size={19} /></span>}
                    <span>
                      <strong>{pastRoom.title}</strong>
                      <small>با {pastRoom.host_name} · {new Date(pastRoom.ended_at ?? pastRoom.started_at).toLocaleDateString("fa-IR")}</small>
                      {pastRoom.description && <small>{pastRoom.description}</small>}
                    </span>
                    <span className={styles.endedBadge}>پایان‌یافته</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className={styles.historyEmpty}>هنوز جلسهٔ پایان‌یافته‌ای ثبت نشده است.</div>
            )}
          </section>

          {profile.role === "advisor" && (
            <section className={styles.createSection} aria-labelledby="create-club-title">
              <span className={styles.createIcon}><Radio size={20} /></span>
              <h2 id="create-club-title">شروع یک جلسه</h2>
              <p>یک کلاب صوتی بساز، لینک دعوت بفرست و نوبت صحبت را مدیریت کن.</p>
              <form onSubmit={(event) => void createRoom(event)}>
                <label>
                  نام جلسه
                  <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={100} required minLength={2} placeholder="مثلاً گفت‌وگوی برنامه‌ریزی هفتگی" />
                </label>
                <label>
                  توضیح کوتاه <small>اختیاری</small>
                  <textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={500} rows={3} placeholder="موضوع جلسه را بنویس…" />
                </label>
                <button type="submit" className={styles.createButton} disabled={busy || !title.trim()}>
                  <Radio size={17} /> {busy ? "در حال شروع…" : "شروع کلاب"}
                </button>
              </form>
              <small className={styles.capacityNote}>ظرفیت هر جلسهٔ صوتی: ۱۲ نفر</small>
            </section>
          )}
        </div>
      )}
    </main>
  );
}
