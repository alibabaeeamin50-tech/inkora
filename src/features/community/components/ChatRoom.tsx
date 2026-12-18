import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent
} from "react";
import {
  AudioLines,
  ArrowUp,
  Paperclip,
  Plus,
  Search,
  Send,
  UsersRound,
  Megaphone,
  MessageCircle,
  Mic,
  Video,
  Square,
  Download,
  Headphones,
  X,
  Radio,
  UserRound,
  UserPlus,
  Reply,
  Forward,
  Pencil,
  Trash2,
  MoreVertical,
  ThumbsUp,
  Heart,
  Laugh,
  PartyPopper,
  HandHeart,
  Flame,
  Star,
  Sparkles,
  Check,
  Eye,
  Rocket,
  Lightbulb,
  Brain,
  Coffee,
  Pizza,
  Music,
  Trophy,
  Crown,
  Shield,
  Smile,
  Pin,
  Ban,
  LockKeyhole,
  Link2
} from "lucide-react";
import { useLiveQuery } from "dexie-react-hooks";
import { Toaster, toast } from "sonner";

import { useAudioRecorder } from "../../audio/hooks/useAudioRecorder";
import { useVideoRecorder } from "../hooks/useVideoRecorder";
import { inkoraDB } from "../../storage/db/inkora.db";
import { sanitizeCommunityCodeInput } from "../services/communityCode";
import type {
  ChatAttachmentRecord,
  ChatConversationRecord,
  ChatConversationType,
  ChatMessageRecord,
  CommunityProfileRecord
} from "../../storage/models/storage.types";
import {
  addContactByCode,
  blockCommunityProfile,
  createConversation,
  DEFAULT_CHAT_ADMIN_SETTINGS,
  deleteChatMessage,
  editChatMessage,
  forwardChatMessage,
  getContactsForProfile,
  getBlockedProfileIds,
  hasCommunityBlockBetweenProfiles,
  joinChatConversation,
  openPrivateConversation,
  sendChatMessage,
  unblockCommunityProfile,
  toggleChatReaction
} from "../services/communityService";
import {
  CHAT_REACTION_IDS,
  pinConversationMessage,
  type ChatReactionId,
  type CommunityContactWithProfile
} from "../services/communityService";
import { ChatAdminDialog } from "./ChatAdminDialog";
import styles from "./ChatRoom.module.css";

interface ChatRoomProps {
  profile?: CommunityProfileRecord;
  targetConversationId?: string | null;
  onTargetConversationConsumed?: () => void;
}

const EMPTY_CONVERSATIONS: ChatConversationRecord[] = [];
const EMPTY_MESSAGES: ChatMessageRecord[] = [];
const EMPTY_PROFILE_IDS: string[] = [];

type ConversationFilter = "all" | "group" | "channel";
type ChatSidebarView = "chats" | "contacts";
type ChatReaction = ChatReactionId;
const CHAT_REACTIONS = [
  { id: "like", label: "پسندیدم", Icon: ThumbsUp, color: "#4b83ef" },
  { id: "love", label: "عالی", Icon: Heart, color: "#ed5e75" },
  { id: "laugh", label: "خنده‌دار", Icon: Laugh, color: "#e9a43c" },
  { id: "celebrate", label: "تبریک", Icon: PartyPopper, color: "#aa67dc" },
  { id: "thanks", label: "سپاس", Icon: HandHeart, color: "#36a780" },
  { id: "fire", label: "محشر", Icon: Flame, color: "#f0783f" },
  { id: "star", label: "درخشان", Icon: Star, color: "#e9ac38" },
  { id: "sparkle", label: "خاص", Icon: Sparkles, color: "#8a6ce0" },
  { id: "check", label: "تأیید", Icon: Check, color: "#36aa72" },
  { id: "eyes", label: "دیدم", Icon: Eye, color: "#397fbb" },
  { id: "rocket", label: "بزن بریم", Icon: Rocket, color: "#e66a4d" },
  { id: "idea", label: "ایده", Icon: Lightbulb, color: "#dfa634" },
  { id: "brain", label: "هوشمندانه", Icon: Brain, color: "#8d66bc" },
  { id: "coffee", label: "آرامش", Icon: Coffee, color: "#9b6b4a" },
  { id: "pizza", label: "خوشمزه", Icon: Pizza, color: "#df7047" },
  { id: "music", label: "حال خوب", Icon: Music, color: "#4b88c9" },
  { id: "trophy", label: "آفرین", Icon: Trophy, color: "#d7a136" },
  { id: "crown", label: "درجه‌یک", Icon: Crown, color: "#bb8b32" },
  { id: "shield", label: "قابل اعتماد", Icon: Shield, color: "#478e85" },
  { id: "smile", label: "دوست‌داشتنی", Icon: Smile, color: "#de8a47" }
] satisfies Array<{
  id: ChatReaction;
  label: string;
  Icon: typeof ThumbsUp;
  color: string;
}>;
const EMPTY_CONTACTS: CommunityContactWithProfile[] = [];

const TYPE_LABELS: Record<ChatConversationType, string> = {
  direct: "گفت‌وگو",
  group: "گروه",
  channel: "کانال"
};

function ConversationIcon({ type, avatarBlob }: { type: ChatConversationType; avatarBlob?: Blob }) {
  const [avatarUrl, setAvatarUrl] = useState("");
  useEffect(() => {
    if (!avatarBlob) {
      setAvatarUrl("");
      return;
    }
    const url = URL.createObjectURL(avatarBlob);
    setAvatarUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [avatarBlob]);
  if (avatarUrl) return <img className={styles.conversationPhoto} src={avatarUrl} alt="" />;
  const Icon =
    type === "group" ? UsersRound
      : type === "channel" ? Megaphone
        : UserRound;
  return <Icon size={18} />;
}

function useBlobUrl(blob?: Blob | null): string {
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (!blob) {
      setUrl("");
      return;
    }
    const objectUrl = URL.createObjectURL(blob);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [blob]);
  return url;
}

function formatTime(timestamp: number): string {
  return new Intl.DateTimeFormat("fa-IR", {
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(timestamp));
}

function getDateKey(timestamp: number): string {
  return new Intl.DateTimeFormat("fa-IR", {
    year: "numeric",
    month: "numeric",
    day: "numeric"
  }).format(new Date(timestamp));
}

function formatDateLabel(timestamp: number): string {
  return new Intl.DateTimeFormat("fa-IR", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric"
  }).format(new Date(timestamp));
}

function formatDuration(milliseconds: number): string {
  const totalSeconds = Math.floor(milliseconds / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function ChatMessageBubble({
  message,
  isMine,
  currentProfileId,
  menuOpen,
  isAdmin,
  isPinned,
  canForward,
  canEdit,
  canDelete,
  reactionsEnabled,
  onToggleMenu,
  onReply,
  onForward,
  onEdit,
  onDelete,
  onReact,
  onPin
}: {
  message: ChatMessageRecord;
  isMine: boolean;
  currentProfileId?: string;
  menuOpen: boolean;
  isAdmin: boolean;
  isPinned: boolean;
  canForward: boolean;
  canEdit: boolean;
  canDelete: boolean;
  reactionsEnabled: boolean;
  onToggleMenu: () => void;
  onReply: () => void;
  onForward: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onReact: (emoji: ChatReaction) => void;
  onPin: () => void;
}) {
  const attachments = useLiveQuery(async () => {
    const ids = message.attachmentIds ?? (message.attachmentId ? [message.attachmentId] : []);
    return (await Promise.all(ids.map((id) => inkoraDB.chatAttachments.get(id))))
      .filter((attachment): attachment is ChatAttachmentRecord => Boolean(attachment));
  }, [message.attachmentId, message.attachmentIds?.join("|")]) ?? [];

  const legacyReactionIds: Record<string, ChatReaction> = {
    "👍": "like",
    "❤️": "love",
    "😂": "laugh",
    "🎉": "celebrate",
    "🙏": "thanks"
  };
  const normalizedReactions = Object.entries(message.reactions ?? {}).reduce<
    Partial<Record<ChatReaction, string[]>>
  >((normalized, [storedId, profileIds]) => {
    const reactionId = CHAT_REACTION_IDS.includes(storedId as ChatReaction)
      ? storedId as ChatReaction
      : legacyReactionIds[storedId];
    if (reactionId) {
      normalized[reactionId] = Array.from(
        new Set([...(normalized[reactionId] ?? []), ...profileIds])
      );
    }
    return normalized;
  }, {});

  return (
    <article id={`chat-message-${message.id}`} className={isMine ? styles.messageMine : styles.messageOther}>
      <div className={styles.messageMenuAnchor}>
        <button
          type="button"
          className={styles.messageMenuTrigger}
          onClick={onToggleMenu}
          aria-label="گزینه‌های پیام"
          aria-expanded={menuOpen}
          title="گزینه‌های پیام"
        >
          <MoreVertical size={16} />
        </button>
        {menuOpen && (
          <div className={styles.messageMenu} role="menu" aria-label="عملیات پیام">
            <div className={styles.messageMenuActions}>
              <button type="button" role="menuitem" onClick={onReply}><Reply size={14} /> پاسخ</button>
              {canForward && <button type="button" role="menuitem" onClick={onForward}><Forward size={14} /> فوروارد</button>}
              {isMine && canEdit && message.kind === "text" && (
                <button type="button" role="menuitem" onClick={onEdit}><Pencil size={14} /> ویرایش</button>
              )}
              {isMine && canDelete && (
                <button type="button" role="menuitem" className={styles.deleteMenuAction} onClick={onDelete}>
                  <Trash2 size={14} /> حذف
                </button>
              )}
              {isAdmin && (
                <button type="button" role="menuitem" onClick={onPin}>
                  <Pin size={14} /> {isPinned ? "برداشتن سنجاق" : "سنجاق پیام"}
                </button>
              )}
            </div>
            {reactionsEnabled && (
              <>
                <span className={styles.reactionMenuHeading}>واکنش</span>
                <div className={styles.messageMenuReactions}>
                  {CHAT_REACTIONS.map(({ id, label, Icon, color }) => (
                    <button
                      type="button"
                      key={id}
                      onClick={() => onReact(id)}
                      aria-label={label}
                      title={label}
                      style={{ color }}
                    >
                      <Icon size={17} strokeWidth={2.1} />
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </div>
      {!isMine && <span className={styles.sender}>{message.senderName}</span>}
      {message.forwardedFromName && (
        <span className={styles.forwardedLabel}>
          <Forward size={12} /> فوروارد از {message.forwardedFromName}
        </span>
      )}
      {message.replyToMessageId && (
        <div className={styles.replyQuote}>
          <strong>{message.replyToSenderName ?? "پاسخ به پیام"}</strong>
          <span>{message.replyToText}</span>
        </div>
      )}
      {message.linkContext && (
        <div className={styles.linkedContextCard}>
          <span><Link2 size={13} /> {message.linkContext.sourceType === "plan-cell" ? "خانهٔ برنامه" : message.linkContext.sourceType === "morning-report" ? "گزارش صبحگاهی" : "گزارش نهایی روز"}</span>
          <strong>{message.linkContext.title}</strong>
          {message.linkContext.subtitle && <small>{message.linkContext.subtitle}</small>}
        </div>
      )}
      {message.text && <p className={styles.messageText}>{message.text}</p>}
      {attachments.length > 0 && (
        <div className={attachments.some((item) => item.mimeType.startsWith("image/")) ? styles.attachmentGrid : styles.attachmentList}>
          {attachments.map((attachment) => <ChatAttachmentPreview key={attachment.id} attachment={attachment} message={message} />)}
        </div>
      )}
      {(message.attachmentId || message.attachmentIds?.length) && !attachments.length && (
        <span className={styles.attachmentLoading}>در حال آماده‌سازی پیوست...</span>
      )}
      {Object.keys(normalizedReactions).length > 0 && (
        <div className={styles.messageReactions}>
          {CHAT_REACTIONS.map(({ id, label, Icon, color }) => {
            const profileIds = normalizedReactions[id];
            if (!profileIds?.length) return null;
            return (
              <button
                type="button"
                key={id}
                className={profileIds.includes(currentProfileId ?? "") ? styles.reactionActive : styles.reactionChip}
                onClick={() => onReact(id)}
                aria-label={`${label}، ${profileIds.length} نفر`}
                disabled={!reactionsEnabled}
                style={{ color }}
              >
                <Icon size={13} strokeWidth={2.2} />
                <span>{profileIds.length.toLocaleString("fa-IR")}</span>
              </button>
            );
          })}
        </div>
      )}
      <div className={styles.messageFooter}>
        {message.editedAt && <span className={styles.editedLabel}>ویرایش‌شده</span>}
        <time className={styles.messageTime}>{formatTime(message.editedAt ?? message.createdAt)}</time>
      </div>
    </article>
  );
}

function ChatAttachmentPreview({
  attachment,
  message
}: {
  attachment: ChatAttachmentRecord;
  message: ChatMessageRecord;
}) {
  const url = useBlobUrl(attachment.blob);

  if (message.kind === "audio") {
    return (
      <div className={styles.audioAttachment}>
        <AudioLines size={17} />
        {url && <audio src={url} controls preload="metadata" aria-label="پیام صوتی" />}
      </div>
    );
  }

  if (message.kind === "video") {
    return <video className={styles.videoMessage} src={url || undefined} controls playsInline preload="metadata" aria-label="پیام ویدیویی" />;
  }

  if (attachment.mimeType.startsWith("image/")) {
    return (
      <a className={styles.imageAttachment} href={url || undefined} target="_blank" rel="noreferrer" download={attachment.fileName}>
        <img src={url || undefined} alt={attachment.fileName} loading="lazy" />
      </a>
    );
  }

  return (
    <a className={styles.fileAttachment} href={url || undefined} download={attachment.fileName}>
      <span className={styles.fileIcon}><Paperclip size={17} /></span>
      <span className={styles.fileName}>
        <strong>{attachment.fileName || message.fileName || "فایل"}</strong>
        <small>{attachment.mimeType || message.mimeType}</small>
      </span>
      <Download size={16} />
    </a>
  );
}
export function ChatRoom({
  profile,
  targetConversationId,
  onTargetConversationConsumed
}: ChatRoomProps) {
  const storedConversations = useLiveQuery(
    () => inkoraDB.chatConversations.orderBy("updatedAt").reverse().toArray(),
    []
  ) ?? EMPTY_CONVERSATIONS;
  const profileDirectory = useLiveQuery(
    () => inkoraDB.communityProfiles.toArray(),
    []
  ) ?? [];
  const contacts = useLiveQuery(
    () => profile
      ? getContactsForProfile(profile.id)
      : Promise.resolve(EMPTY_CONTACTS),
    [profile?.id]
  ) ?? EMPTY_CONTACTS;
  const blockedProfileIds = useLiveQuery(
    () => profile
      ? getBlockedProfileIds(profile.id)
      : Promise.resolve([]),
    [profile?.id]
  ) ?? EMPTY_PROFILE_IDS;
  const blockedProfileSet = useMemo(
    () => new Set(blockedProfileIds),
    [blockedProfileIds]
  );
  const conversations = useMemo(
    () =>
      storedConversations.filter(
        (conversation) =>
          !conversation.ownerProfileId ||
          conversation.ownerProfileId === profile?.id ||
          Boolean(
            profile &&
              conversation.participantProfileIds?.includes(profile.id) &&
              !(
                conversation.type === "direct" &&
                conversation.participantProfileIds.some(
                  (participantId) =>
                    participantId !== profile.id &&
                    blockedProfileSet.has(participantId)
                )
              )
          )
      ),
    [storedConversations, profile, blockedProfileSet]
  );
  const [sidebarView, setSidebarView] = useState<ChatSidebarView>("chats");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<ConversationFilter>("all");
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [addContactOpen, setAddContactOpen] = useState(false);
  const [contactCode, setContactCode] = useState("");
  const [savingContact, setSavingContact] = useState(false);
  const [newType, setNewType] = useState<ChatConversationType>("group");
  const [newName, setNewName] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [replyTarget, setReplyTarget] = useState<ChatMessageRecord | null>(null);
  const [editingMessage, setEditingMessage] = useState<ChatMessageRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ChatMessageRecord | null>(null);
  const [forwardTarget, setForwardTarget] = useState<ChatMessageRecord | null>(null);
  const [openMessageMenuId, setOpenMessageMenuId] = useState<string | null>(null);
  const [adminDialogOpen, setAdminDialogOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messageListRef = useRef<HTMLDivElement>(null);
  const handledShareLinkRef = useRef<string | null>(null);
  const recorder = useAudioRecorder();
  const videoRecorder = useVideoRecorder();
  const videoPreviewUrl = useBlobUrl(videoRecorder.recordingBlob);

  const resolvedTargetConversationId = targetConversationId &&
    conversations.some((conversation) => conversation.id === targetConversationId)
    ? targetConversationId
    : null;
  const effectiveSidebarView = resolvedTargetConversationId ? "chats" : sidebarView;
  const activeId = resolvedTargetConversationId ??
    (conversations.some((conversation) => conversation.id === selectedId)
      ? selectedId
      : conversations[0]?.id ?? null);
  const selectedConversation = conversations.find(
    (conversation) => conversation.id === activeId
  );
  const messages = useLiveQuery(
    () => activeId
      ? inkoraDB.chatMessages
          .where("conversationId")
          .equals(activeId)
          .sortBy("createdAt")
      : Promise.resolve(EMPTY_MESSAGES),
    [activeId]
  ) ?? EMPTY_MESSAGES;
  const pinnedMessage = messages.find(
    (message) => message.id === selectedConversation?.pinnedMessageId
  );

  const filteredConversations = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    return conversations.filter((conversation) => {
      const matchesFilter =
        filter === "all" ||
        (filter === "group" && conversation.type === "group") ||
        (filter === "channel" && conversation.type === "channel");
      const matchesQuery =
        !normalized ||
        `${conversation.name} ${conversation.description}`
          .toLocaleLowerCase()
          .includes(normalized);
      return matchesFilter && matchesQuery;
    });
  }, [conversations, filter, query]);
  const globalMatches = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    if (!normalized || effectiveSidebarView !== "chats") return [];
    return storedConversations.filter((conversation) => {
      if (
        conversation.discoverable === false ||
        (conversation.type !== "group" && conversation.type !== "channel") ||
        conversations.some((ownConversation) => ownConversation.id === conversation.id)
      ) {
        return false;
      }
      const matchesFilter =
        filter === "all" || conversation.type === filter;
      return matchesFilter &&
        `${conversation.name} ${conversation.description}`
          .toLocaleLowerCase()
          .includes(normalized);
    });
  }, [storedConversations, conversations, filter, query, effectiveSidebarView]);
  const visibleContacts = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    return contacts.filter(({ contact, profile: contactProfile }) =>
      !normalized ||
      `${contactProfile.name} ${contact.usernameCode} ${contactProfile.role}`
        .toLocaleLowerCase()
        .includes(normalized)
    );
  }, [contacts, query]);
  const counterpartProfile = selectedConversation?.type === "direct"
    ? profileDirectory.find((candidate) =>
        candidate.id !== profile?.id &&
        selectedConversation.participantProfileIds?.includes(candidate.id)
      )
    : undefined;
  const counterpartBlockRelationship = useLiveQuery(
    () => profile && counterpartProfile
      ? hasCommunityBlockBetweenProfiles(profile.id, counterpartProfile.id)
      : Promise.resolve(false),
    [profile?.id, counterpartProfile?.id]
  ) ?? false;
  const selectedIsAdmin = Boolean(
    profile &&
    selectedConversation &&
    (selectedConversation.ownerProfileId === profile.id ||
      (!selectedConversation.ownerProfileId && selectedConversation.participantProfileIds?.[0] === profile.id) ||
      selectedConversation.adminProfileIds?.includes(profile.id))
  );
  const selectedSettings = {
    ...DEFAULT_CHAT_ADMIN_SETTINGS,
    ...selectedConversation?.adminSettings
  };
  const selectedContactBlockedByMe = Boolean(
    counterpartProfile && blockedProfileSet.has(counterpartProfile.id)
  );
  const selectedContactBlocked = Boolean(
    counterpartProfile &&
      (selectedContactBlockedByMe || counterpartBlockRelationship)
  );
  const canSendInSelectedConversation = Boolean(
    selectedConversation &&
    profile &&
    !selectedContactBlocked &&
    (selectedIsAdmin ||
      (!selectedSettings.paused &&
        !selectedConversation.mutedProfileIds?.includes(profile.id) &&
        (selectedConversation.type !== "channel" || selectedSettings.memberPostingEnabled)))
  );

  const getConversationTitle = (conversation: ChatConversationRecord) =>
    conversation.type === "direct"
      ? profileDirectory.find((candidate) =>
          candidate.id !== profile?.id &&
          conversation.participantProfileIds?.includes(candidate.id)
        )?.name ?? conversation.name
      : conversation.name;

  const selectConversation = useCallback((conversationId: string) => {
    setSelectedId(conversationId);
    setReplyTarget(null);
    setEditingMessage(null);
    setDraft("");
    setOpenMessageMenuId(null);
    onTargetConversationConsumed?.();
  }, [onTargetConversationConsumed]);

  useEffect(() => {
    messageListRef.current?.scrollTo({
      top: messageListRef.current.scrollHeight,
      behavior: "smooth"
    });
  }, [messages.length, activeId]);

  useEffect(() => {
    const profileId = profile?.id;
    if (!profileId || storedConversations.length === 0) return;
    const url = new URL(window.location.href);
    const publicSlug = url.searchParams.get("public");
    const inviteToken = url.searchParams.get("invite");
    if (!publicSlug && !inviteToken) return;
    const key = `${publicSlug ?? ""}:${inviteToken ?? ""}`;
    if (handledShareLinkRef.current === key) return;
    const conversation = storedConversations.find((candidate) =>
      publicSlug
        ? candidate.publicSlug === publicSlug
        : candidate.inviteToken === inviteToken
    );
    if (!conversation) return;

    handledShareLinkRef.current = key;
    void (async () => {
      try {
        const result = await joinChatConversation(
          conversation.id,
          profileId,
          inviteToken ? "invite" : "public"
        );
        if (result === "requested") {
          toast.success("درخواست پیوستن برای مدیران فرستاده شد.");
        } else {
          selectConversation(conversation.id);
          setSidebarView("chats");
          toast.success(
            result === "already-member"
              ? `عضو «${conversation.name}» هستی.`
              : `به «${conversation.name}» پیوستی.`
          );
        }
      } catch (error) {
        console.error("Opening a local community share link failed:", error);
        toast.error(error instanceof Error ? error.message : "باز کردن لینک ناموفق بود.");
      } finally {
        url.searchParams.delete("public");
        url.searchParams.delete("invite");
        window.history.replaceState(window.history.state, "", url.toString());
      }
    })();
  }, [profile?.id, storedConversations, selectConversation]);

  const handleCreateConversation = async (event: FormEvent) => {
    event.preventDefault();
    if (!profile) {
      toast.error("برای ساخت گفت‌وگو ابتدا وارد حساب شو.");
      return;
    }
    try {
      const conversation = await createConversation(
        newName,
        newType,
        profile.id,
        newDescription
      );
      selectConversation(conversation.id);
      setSidebarView("chats");
      setCreateOpen(false);
      setNewName("");
      setNewDescription("");
      toast.success(`${TYPE_LABELS[newType]} محلی ساخته شد.`);
    } catch (error) {
      console.error("Creating a local conversation failed:", error);
      toast.error(error instanceof Error ? error.message : "ساخت گفت‌وگو ناموفق بود.");
    }
  };

  const handleAddContact = async (event: FormEvent) => {
    event.preventDefault();
    if (!profile || savingContact) return;
    setSavingContact(true);
    try {
      const { profile: contactProfile } = await addContactByCode(
        profile.id,
        contactCode
      );
      setContactCode("");
      setAddContactOpen(false);
      setSidebarView("contacts");
      setQuery("");
      toast.success(`${contactProfile.name} به مخاطبین اضافه شد.`);
    } catch (error) {
      console.error("Adding a local contact failed:", error);
      toast.error(error instanceof Error ? error.message : "افزودن مخاطب ناموفق بود.");
    } finally {
      setSavingContact(false);
    }
  };

  const handleOpenContact = async (contact: CommunityContactWithProfile) => {
    if (!profile) return;
    try {
      const conversation = await openPrivateConversation(
        profile.id,
        contact.profile.id
      );
      selectConversation(conversation.id);
      setSidebarView("chats");
      setQuery("");
    } catch (error) {
      console.error("Opening a private conversation failed:", error);
      toast.error(error instanceof Error ? error.message : "باز کردن گفت‌وگو ناموفق بود.");
    }
  };

  const handleJoinConversation = async (
    conversation: ChatConversationRecord
  ) => {
    if (!profile) return;
    try {
      const result = await joinChatConversation(conversation.id, profile.id);
      if (result !== "requested") {
        selectConversation(conversation.id);
        setQuery("");
        toast.success(
          result === "already-member"
            ? `عضو ${TYPE_LABELS[conversation.type]} «${conversation.name}» هستی.`
            : `به ${TYPE_LABELS[conversation.type]} «${conversation.name}» پیوستی.`
        );
      } else {
        toast.success("درخواست پیوستن برای مدیران فرستاده شد.");
      }
    } catch (error) {
      console.error("Joining a local conversation failed:", error);
      toast.error(error instanceof Error ? error.message : "پیوستن ناموفق بود.");
    }
  };

  const handleToggleBlock = async (contact: CommunityContactWithProfile) => {
    if (!profile) return;
    const isBlocked = blockedProfileSet.has(contact.profile.id);
    try {
      if (isBlocked) {
        await unblockCommunityProfile(profile.id, contact.profile.id);
        toast.success("مخاطب از فهرست مسدودها برداشته شد.");
      } else {
        await blockCommunityProfile(profile.id, contact.profile.id);
        toast.success("مخاطب مسدود شد؛ گفت‌وگوی خصوصی با او غیرفعال است.");
      }
    } catch (error) {
      console.error("Changing a local contact block failed:", error);
      toast.error(error instanceof Error ? error.message : "تغییر وضعیت مسدودسازی ناموفق بود.");
    }
  };

  const handlePinMessage = async (message: ChatMessageRecord) => {
    if (!profile || !selectedConversation) return;
    try {
      await pinConversationMessage({
        conversationId: selectedConversation.id,
        actorProfileId: profile.id,
        messageId: selectedConversation.pinnedMessageId === message.id
          ? undefined
          : message.id
      });
      setOpenMessageMenuId(null);
      toast.success(
        selectedConversation.pinnedMessageId === message.id
          ? "سنجاق پیام برداشته شد."
          : "پیام برای اعضا سنجاق شد."
      );
    } catch (error) {
      console.error("Pinning a chat message failed:", error);
      toast.error(error instanceof Error ? error.message : "سنجاق پیام ناموفق بود.");
    }
  };

  const handleSendText = async () => {
    const text = draft.trim();
    if (!activeId || !profile || !text || sending) return;
    setSending(true);
    try {
      if (editingMessage) {
        await editChatMessage(editingMessage.id, profile.id, text);
        setEditingMessage(null);
      } else {
        await sendChatMessage({
          conversationId: activeId,
          senderProfileId: profile.id,
          senderName: profile.name,
          kind: "text",
          text,
          replyToMessageId: replyTarget?.id
        });
        setReplyTarget(null);
      }
      setDraft("");
    } catch (error) {
      console.error("Saving a local chat message failed:", error);
      toast.error(error instanceof Error ? error.message : "ذخیره پیام ناموفق بود.");
    } finally {
      setSending(false);
    }
  };

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!files.length || !activeId || !profile) return;
    if (files.length > 10) {
      toast.error("در هر پیام حداکثر ۱۰ فایل می‌توانید بفرستید.");
      return;
    }
    if (files.some((file) => file.size > 25 * 1024 * 1024)) {
      toast.error("حجم هر فایل باید کمتر از ۲۵ مگابایت باشد.");
      return;
    }
    if (files.reduce((total, file) => total + file.size, 0) > 50 * 1024 * 1024) {
      toast.error("حجم مجموع فایل‌های یک پیام باید کمتر از ۵۰ مگابایت باشد.");
      return;
    }
    setSending(true);
    try {
      await sendChatMessage({
        conversationId: activeId,
        senderProfileId: profile.id,
        senderName: profile.name,
        kind: "file",
        files,
        replyToMessageId: replyTarget?.id
      });
      setReplyTarget(null);
      toast.success("فایل در فضای محلی ذخیره شد.");
    } catch (error) {
      console.error("Saving a chat file failed:", error);
      toast.error(error instanceof Error ? error.message : "ارسال فایل ناموفق بود.");
    } finally {
      setSending(false);
    }
  };

  const handleSendAudio = async () => {
    if (!activeId || !profile || !recorder.recordingBlob) return;
    setSending(true);
    try {
      await sendChatMessage({
        conversationId: activeId,
        senderProfileId: profile.id,
        senderName: profile.name,
        kind: "audio",
        file: recorder.recordingBlob,
        fileName: `voice-${Date.now()}.${recorder.mimeType.includes("mp4") ? "m4a" : "webm"}`,
        replyToMessageId: replyTarget?.id
      });
      setReplyTarget(null);
      recorder.discardRecording();
      toast.success("پیام صوتی در فضای محلی ذخیره شد.");
    } catch (error) {
      console.error("Saving a voice message failed:", error);
      toast.error(error instanceof Error ? error.message : "ذخیره پیام صوتی ناموفق بود.");
    } finally {
      setSending(false);
    }
  };

  const handleSendVideo = async () => {
    if (!activeId || !profile || !videoRecorder.recordingBlob || sending) return;
    setSending(true);
    try {
      const mimeType = videoRecorder.recordingBlob.type || "video/webm";
      const extension = mimeType.includes("mp4") ? "mp4" : "webm";
      const file = new File([videoRecorder.recordingBlob], `video-note-${Date.now()}.${extension}`, {
        type: mimeType
      });
      await sendChatMessage({
        conversationId: activeId,
        senderProfileId: profile.id,
        senderName: profile.name,
        kind: "video",
        file,
        replyToMessageId: replyTarget?.id
      });
      setReplyTarget(null);
      videoRecorder.discardRecording();
      toast.success("ویدیومسج ارسال شد.");
    } catch (error) {
      console.error("Saving a video message failed:", error);
      toast.error(error instanceof Error ? error.message : "ارسال ویدیومسج ناموفق بود.");
    } finally {
      setSending(false);
    }
  };

  const handleDeleteMessage = async () => {
    if (!deleteTarget || !profile) return;
    try {
      await deleteChatMessage(deleteTarget.id, profile.id);
      setDeleteTarget(null);
      toast.success("پیام حذف شد.");
    } catch (error) {
      console.error("Deleting a chat message failed:", error);
      toast.error(error instanceof Error ? error.message : "حذف پیام ناموفق بود.");
    }
  };

  const handleForwardMessage = async (targetConversationId: string) => {
    if (!forwardTarget || !profile) return;
    try {
      await forwardChatMessage({
        messageId: forwardTarget.id,
        targetConversationId,
        profileId: profile.id,
        senderName: profile.name
      });
      setForwardTarget(null);
      toast.success("پیام فوروارد شد.");
    } catch (error) {
      console.error("Forwarding a chat message failed:", error);
      toast.error(error instanceof Error ? error.message : "فوروارد پیام ناموفق بود.");
    }
  };

  const handleReaction = async (messageId: string, emoji: ChatReaction) => {
    if (!profile) return;
    try {
      await toggleChatReaction(messageId, profile.id, emoji);
    } catch (error) {
      console.error("Toggling a message reaction failed:", error);
      toast.error(error instanceof Error ? error.message : "ثبت واکنش ناموفق بود.");
    }
  };

  const startEditingMessage = (message: ChatMessageRecord) => {
    setReplyTarget(null);
    setEditingMessage(message);
    setDraft(message.text);
  };

  const handleComposerKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void handleSendText();
    }
  };

  return (
    <section className={styles.page} dir="rtl">
      <Toaster position="top-center" dir="rtl" richColors />
      <header className={styles.pageHeader}>
        <div>
          <span className={styles.eyebrow}>فضای گفت‌وگو</span>
          <h1>چت‌روم</h1>
          <p>
            گفت‌وگوها با پروفایل {profile?.name ?? "محلی"} ثبت می‌شوند؛ فعلاً فقط روی همین دستگاه.
          </p>
        </div>
        <div className={styles.localBadge}>
          <span />
          نسخه محلی
        </div>
      </header>

      <div className={styles.chatLayout}>
        <aside className={styles.sidebar}>
          <div className={styles.sidebarTop}>
            <div className={styles.sidebarTitle}>
              <strong>{effectiveSidebarView === "chats" ? "گفت‌وگوها" : "مخاطبین"}</strong>
              <span>{(effectiveSidebarView === "chats" ? conversations : contacts).length.toLocaleString("fa-IR")}</span>
            </div>
            <button
              type="button"
              className={styles.addButton}
              onClick={() => effectiveSidebarView === "chats" ? setCreateOpen(true) : setAddContactOpen(true)}
              aria-label={effectiveSidebarView === "chats" ? "ساخت گروه یا کانال" : "افزودن مخاطب"}
              title={effectiveSidebarView === "chats" ? "ساخت گروه یا کانال" : "افزودن مخاطب"}
            >
              {effectiveSidebarView === "chats" ? <Plus size={19} /> : <UserPlus size={18} />}
            </button>
          </div>

          <div className={styles.sidebarModes}>
            <button
              type="button"
              className={effectiveSidebarView === "chats" ? styles.sidebarModeActive : styles.sidebarMode}
              onClick={() => {
                onTargetConversationConsumed?.();
                setSidebarView("chats");
              }}
            >
              <MessageCircle size={14} /> گفت‌وگوها
            </button>
            <button
              type="button"
              className={effectiveSidebarView === "contacts" ? styles.sidebarModeActive : styles.sidebarMode}
              onClick={() => {
                onTargetConversationConsumed?.();
                setSidebarView("contacts");
              }}
            >
              <UsersRound size={14} /> مخاطبین
            </button>
          </div>

          <label className={styles.search}>
            <Search size={16} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={effectiveSidebarView === "chats" ? "جستجو در چت‌ها و گروه‌ها..." : "جستجو در مخاطبین..."}
              aria-label={effectiveSidebarView === "chats" ? "جستجوی سراسری گفت‌وگوها" : "جستجوی مخاطبین"}
            />
          </label>

          {effectiveSidebarView === "chats" && (
            <div className={styles.filters}>
              {([
                ["all", "همه"],
                ["group", "گروه‌ها"],
                ["channel", "کانال‌ها"]
              ] as const).map(([id, label]) => (
                <button
                  type="button"
                  key={id}
                  className={filter === id ? styles.filterActive : styles.filter}
                  onClick={() => setFilter(id)}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          <div className={styles.conversationList}>
            {effectiveSidebarView === "chats" && filteredConversations.map((conversation) => (
              <ConversationRow
                key={conversation.id}
                conversation={conversation}
                title={getConversationTitle(conversation)}
                selected={conversation.id === activeId}
                onClick={() => selectConversation(conversation.id)}
              />
            ))}
            {effectiveSidebarView === "chats" && globalMatches.length > 0 && (
              <>
                <div className={styles.resultsHeading}>
                  <Search size={13} /> گروه‌ها و کانال‌های قابل‌جستجو در این مرورگر
                </div>
                {globalMatches.map((conversation) => (
                  <div className={styles.discoverableRow} key={conversation.id}>
                    <span className={`${styles.conversationAvatar} ${styles[conversation.type]}`}>
                      <ConversationIcon type={conversation.type} avatarBlob={conversation.avatarBlob} />
                    </span>
                    <span className={styles.discoverableInfo}>
                      <strong>{conversation.name}</strong>
                      <small>{TYPE_LABELS[conversation.type]} · {conversation.description || "بدون توضیحات"}</small>
                    </span>
                    <button
                      type="button"
                      className={styles.joinButton}
                      onClick={() => void handleJoinConversation(conversation)}
                    >
                      پیوستن
                    </button>
                  </div>
                ))}
              </>
            )}
            {effectiveSidebarView === "contacts" && visibleContacts.map(({ contact, profile: contactProfile }) => (
              <div className={styles.contactRow} key={contact.id}>
                <button
                  type="button"
                  className={styles.contactOpen}
                  onClick={() => void handleOpenContact({ contact, profile: contactProfile })}
                  disabled={blockedProfileSet.has(contactProfile.id)}
                  aria-label={`گفت‌وگو با ${contactProfile.name}`}
                >
                  <span className={styles.contactAvatar}><UserRound size={17} /></span>
                  <span className={styles.contactInfo}>
                    <strong>{contactProfile.name}</strong>
                    <small>
                      {blockedProfileSet.has(contactProfile.id)
                        ? "مسدودشده"
                        : `${contactProfile.role === "advisor" ? "مشاور" : "محصل"} · نام کاربری ${contact.usernameCode}`}
                    </small>
                  </span>
                  <MessageCircle size={15} />
                </button>
                <button
                  type="button"
                  className={blockedProfileSet.has(contactProfile.id) ? styles.unblockContactButton : styles.blockContactButton}
                  onClick={() => void handleToggleBlock({ contact, profile: contactProfile })}
                  aria-label={blockedProfileSet.has(contactProfile.id) ? `رفع مسدودیت ${contactProfile.name}` : `مسدود کردن ${contactProfile.name}`}
                  title={blockedProfileSet.has(contactProfile.id) ? "رفع مسدودیت" : "مسدود کردن"}
                >
                  {blockedProfileSet.has(contactProfile.id) ? <LockKeyhole size={15} /> : <Ban size={15} />}
                </button>
              </div>
            ))}
            {effectiveSidebarView === "chats" &&
              filteredConversations.length === 0 &&
              globalMatches.length === 0 && (
              <div className={styles.listEmpty}>
                <span className={styles.emptyIcon}><MessageCircle size={22} /></span>
                <strong>{query ? "نتیجه‌ای پیدا نشد" : "هنوز گفت‌وگویی نیست"}</strong>
                <span>{query ? "نام دیگری را جستجو کن یا یک گروه محلی بساز." : "یک گروه یا کانال محلی بساز."}</span>
                <button type="button" onClick={() => setCreateOpen(true)}>
                  <Plus size={15} /> ساخت گروه یا کانال
                </button>
              </div>
            )}
            {effectiveSidebarView === "contacts" && visibleContacts.length === 0 && (
              <div className={styles.listEmpty}>
                <span className={styles.emptyIcon}><UsersRound size={22} /></span>
                <strong>{query ? "مخاطبی پیدا نشد" : "هنوز مخاطبی نداری"}</strong>
                <span>با کد ۱۰نویسه‌ای پروفایل، مخاطب اضافه کن.</span>
                <button type="button" onClick={() => setAddContactOpen(true)}>
                  <UserPlus size={15} /> افزودن مخاطب
                </button>
              </div>
            )}
          </div>
          <div className={styles.sidebarFoot}>
            <span className={styles.secureIcon}><ShieldIcon /></span>
            پیام‌ها روی همین دستگاه ذخیره می‌شوند
          </div>
        </aside>

        <section className={styles.thread}>
          {selectedConversation ? (
            <>
              <header className={styles.threadHeader}>
                <div className={styles.threadAvatar}>
                  <ConversationIcon type={selectedConversation.type} avatarBlob={selectedConversation.avatarBlob} />
                </div>
                <div className={styles.threadHeading}>
                  <h2>{getConversationTitle(selectedConversation)}</h2>
                  <span>
                    {selectedConversation.type === "direct" && counterpartProfile
                      ? `${counterpartProfile.role === "advisor" ? "مشاور" : "محصل"} · نام کاربری ${counterpartProfile.code}`
                      : `${TYPE_LABELS[selectedConversation.type]} · ${selectedConversation.description || "فضای گفت‌وگوی محلی"}`}
                    {selectedConversation.type !== "direct" &&
                      (!selectedSettings.hideMemberList || selectedIsAdmin) &&
                      ` · ${(selectedConversation.participantProfileIds?.length ?? 0).toLocaleString("fa-IR")} عضو`}
                  </span>
                </div>
                <span className={styles.localOnly}>فقط این دستگاه</span>
                {selectedConversation.type !== "direct" && selectedIsAdmin && (
                  <button
                    type="button"
                    className={styles.threadAdminButton}
                    onClick={() => setAdminDialogOpen(true)}
                    aria-label="مدیریت گروه یا کانال"
                  >
                    <Shield size={15} /> مدیریت
                  </button>
                )}
              </header>

              {pinnedMessage && (
                <div className={styles.pinnedBanner}>
                  <button
                    type="button"
                    className={styles.pinnedContent}
                    onClick={() => messageListRef.current
                      ?.querySelector(`#chat-message-${pinnedMessage.id}`)
                      ?.scrollIntoView({ behavior: "smooth", block: "center" })}
                  >
                    <Pin size={14} />
                    <span>
                      <strong>پیام سنجاق‌شده</strong>
                      <small>{pinnedMessage.text || pinnedMessage.fileName || "پیوست"}</small>
                    </span>
                  </button>
                  {selectedIsAdmin && (
                    <button
                      type="button"
                      className={styles.unpinButton}
                      onClick={() => void handlePinMessage(pinnedMessage)}
                      aria-label="برداشتن پیام سنجاق‌شده"
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>
              )}

              <div className={styles.messages} ref={messageListRef}>
                <div className={styles.threadIntro}>
                  <div className={styles.introAvatar}>
                    {counterpartProfile && selectedConversation.type === "direct"
                      ? <UserRound size={20} />
                      : <ConversationIcon type={selectedConversation.type} avatarBlob={selectedConversation.avatarBlob} />}
                  </div>
                  <strong>{getConversationTitle(selectedConversation)}</strong>
                  <span>
                    {counterpartProfile && selectedConversation.type === "direct"
                      ? `${counterpartProfile.role === "advisor" ? "مشاور" : "محصل"} · نام کاربری ${counterpartProfile.code} · پیام‌ها فقط در همین مرورگر ذخیره می‌شوند.`
                      : "این گفت‌وگو آماده است. پیام‌ها و پیوست‌ها فعلاً فقط در IndexedDB همین مرورگر نگه‌داری می‌شوند."}
                  </span>
                </div>
                {messages.map((message, index) => {
                  const newDate = index === 0 ||
                    getDateKey(messages[index - 1].createdAt) !== getDateKey(message.createdAt);
                  return (
                    <Fragment key={message.id}>
                      {newDate && (
                        <div className={styles.dateDivider}>
                          <span>{formatDateLabel(message.createdAt)}</span>
                        </div>
                      )}
                      <ChatMessageBubble
                        message={message}
                        currentProfileId={profile?.id}
                        isMine={
                          message.senderProfileId
                            ? message.senderProfileId === profile?.id
                            : message.senderName === (profile?.name ?? "کاربر")
                        }
                        menuOpen={openMessageMenuId === message.id}
                        isAdmin={selectedIsAdmin}
                        isPinned={selectedConversation.pinnedMessageId === message.id}
                        canForward={selectedIsAdmin || !selectedSettings.protectContent}
                        canEdit={selectedIsAdmin || selectedSettings.memberCanEditMessages !== false}
                        canDelete={selectedIsAdmin || selectedSettings.memberCanDeleteMessages !== false}
                        reactionsEnabled={selectedIsAdmin || selectedSettings.allowReactions}
                        onToggleMenu={() => setOpenMessageMenuId((openId) =>
                          openId === message.id ? null : message.id
                        )}
                        onReply={() => {
                          setEditingMessage(null);
                          setReplyTarget(message);
                          setOpenMessageMenuId(null);
                        }}
                        onForward={() => {
                          setForwardTarget(message);
                          setOpenMessageMenuId(null);
                        }}
                        onEdit={() => {
                          startEditingMessage(message);
                          setOpenMessageMenuId(null);
                        }}
                        onDelete={() => {
                          setDeleteTarget(message);
                          setOpenMessageMenuId(null);
                        }}
                        onReact={(reactionId) => {
                          setOpenMessageMenuId(null);
                          void handleReaction(message.id, reactionId);
                        }}
                        onPin={() => void handlePinMessage(message)}
                      />
                    </Fragment>
                  );
                })}
              </div>

              <div className={styles.composerArea}>
                {!canSendInSelectedConversation && (
                  <div className={styles.blockedNotice} role="status">
                    <LockKeyhole size={14} />
                    {selectedContactBlocked
                      ? selectedContactBlockedByMe
                        ? "این مخاطب را مسدود کرده‌ای؛ برای ادامه ابتدا رفع مسدودیت کن."
                        : "تعامل با این مخاطب به‌دلیل تنظیم مسدودسازی ممکن نیست."
                      : selectedSettings.paused
                        ? "ارسال پیام در این فضا موقتاً متوقف شده است."
                        : "اجازه ارسال پیام در این فضا را نداری."}
                  </div>
                )}
                {(replyTarget || editingMessage) && (
                  <div className={styles.composerContext}>
                    <span className={styles.contextIcon}>
                      {editingMessage ? <Pencil size={14} /> : <Reply size={14} />}
                    </span>
                    <span>
                      <strong>{editingMessage ? "ویرایش پیام" : `پاسخ به ${replyTarget?.senderName}`}</strong>
                      <small>{editingMessage?.text ?? replyTarget?.text ?? (replyTarget?.kind === "audio" ? "پیام صوتی" : `فایل: ${replyTarget?.fileName ?? ""}`)}</small>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingMessage(null);
                        setReplyTarget(null);
                        setDraft("");
                      }}
                      aria-label="لغو پاسخ یا ویرایش"
                    >
                      <X size={15} />
                    </button>
                  </div>
                )}
                {recorder.status === "recording" && (
                  <div className={styles.recordingStatus}>
                    <span className={styles.recordingDot} />
                    <strong>در حال ضبط</strong>
                    <time>{formatDuration(recorder.elapsedMs)}</time>
                    <button type="button" onClick={recorder.stopRecording}>
                      <Square size={13} fill="currentColor" /> پایان ضبط
                    </button>
                  </div>
                )}
                {recorder.status === "ready" && recorder.recordingBlob && (
                  <div className={styles.recordingPreview}>
                    <div><Headphones size={17} /><span>صدای ضبط‌شده آماده است</span></div>
                    <span>{formatDuration(recorder.elapsedMs)}</span>
                    <button type="button" onClick={recorder.discardRecording} aria-label="لغو پیام صوتی">
                      <X size={16} />
                    </button>
                    <button type="button" className={styles.sendAudio} onClick={() => void handleSendAudio()} disabled={sending}>
                      ارسال صدا <Send size={14} />
                    </button>
                  </div>
                )}
                {videoRecorder.status === "recording" && (
                  <div className={styles.recordingStatus}>
                    <span className={styles.recordingDot} />
                    <strong>در حال ضبط ویدیومسج</strong>
                    <time>{formatDuration(videoRecorder.elapsedMs)}</time>
                    <button type="button" onClick={videoRecorder.stopRecording}><Square size={13} fill="currentColor" /> پایان ضبط</button>
                  </div>
                )}
                {videoRecorder.status === "ready" && videoRecorder.recordingBlob && (
                  <div className={styles.videoRecordingPreview}>
                    <video src={videoPreviewUrl} controls playsInline />
                    <div>
                      <span>ویدیومسج آماده ارسال · {formatDuration(videoRecorder.elapsedMs)}</span>
                      <button type="button" onClick={videoRecorder.discardRecording} aria-label="لغو ویدیومسج"><X size={15} /></button>
                      <button type="button" className={styles.sendAudio} onClick={() => void handleSendVideo()} disabled={sending}>ارسال ویدیو <Send size={14} /></button>
                    </div>
                  </div>
                )}
                {recorder.error && <p className={styles.recorderError}>{recorder.error}</p>}
                {videoRecorder.error && <p className={styles.recorderError}>{videoRecorder.error}</p>}
                <div className={styles.composer}>
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    hidden
                    onChange={(event) => void handleFile(event)}
                    aria-label="انتخاب فایل برای ارسال"
                  />
                  <button
                    type="button"
                    className={styles.composerIcon}
                    onClick={() => fileInputRef.current?.click()}
                    disabled={sending || recorder.status === "recording" || videoRecorder.status === "recording" || Boolean(editingMessage) ||
                      !canSendInSelectedConversation ||
                      (!selectedSettings.allowFileAttachments && !selectedIsAdmin)}
                    aria-label="ارسال فایل"
                    title="ارسال فایل"
                  >
                    <Paperclip size={19} />
                  </button>
                  <textarea
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    onKeyDown={handleComposerKeyDown}
                    placeholder={`پیام خود را بنویسید، ${profile?.name ?? "کاربر"}...`}
                    aria-label="متن پیام"
                    maxLength={selectedSettings.maxMessageCharacters}
                    rows={1}
                    disabled={recorder.status === "recording" || videoRecorder.status === "recording" || !canSendInSelectedConversation}
                  />
                  {draft.trim() ? (
                    <button
                      type="button"
                      className={styles.sendButton}
                      onClick={() => void handleSendText()}
                      disabled={sending || !canSendInSelectedConversation}
                      aria-label="ارسال پیام"
                    >
                      <ArrowUp size={19} />
                    </button>
                  ) : recorder.status === "recording" ? (
                    <button
                      type="button"
                      className={styles.recordButtonActive}
                      onClick={recorder.stopRecording}
                      aria-label="پایان ضبط صدا"
                    >
                      <Square size={17} fill="currentColor" />
                    </button>
                  ) : (
                    <>
                    <button
                      type="button"
                      className={videoRecorder.status === "recording" ? styles.recordButtonActive : styles.composerIcon}
                      onClick={() => videoRecorder.status === "recording" ? videoRecorder.stopRecording() : void videoRecorder.startRecording()}
                      disabled={sending || videoRecorder.status === "ready" || Boolean(editingMessage) ||
                        !canSendInSelectedConversation || (!selectedSettings.allowVoiceMessages && !selectedIsAdmin)}
                      aria-label={videoRecorder.status === "recording" ? "پایان ضبط ویدیومسج" : "ضبط ویدیومسج"}
                      title="ضبط ویدیومسج (حداکثر ۶۰ ثانیه)"
                    >
                      {videoRecorder.status === "recording" ? <Square size={16} fill="currentColor" /> : <Video size={19} />}
                    </button>
                    <button
                      type="button"
                      className={styles.composerIcon}
                      onClick={() => void recorder.startRecording()}
                      disabled={sending || recorder.status === "ready" || videoRecorder.status !== "idle" || Boolean(editingMessage) ||
                        !canSendInSelectedConversation ||
                        (!selectedSettings.allowVoiceMessages && !selectedIsAdmin)}
                      aria-label="ضبط پیام صوتی"
                      title="ضبط پیام صوتی"
                    >
                      <Mic size={19} />
                    </button>
                    </>
                  )}
                </div>
                <div className={styles.composerHint}>
                  <span>Enter برای ارسال · Shift + Enter برای خط جدید</span>
                  <span><Radio size={12} /> انتقال آنلاین در نسخه بعدی</span>
                </div>
              </div>
            </>
          ) : (
            <div className={styles.threadEmpty}>
              <span className={styles.emptyIconLarge}><MessageCircle size={30} /></span>
              <h2>گفت‌وگوی خودت را شروع کن</h2>
              <p>از مخاطبین یک گفت‌وگوی خصوصی شروع کن یا گروه و کانال بساز.</p>
              <button type="button" onClick={() => setCreateOpen(true)}>
                <Plus size={16} /> ساخت گروه یا کانال
              </button>
            </div>
          )}
        </section>
      </div>

      {createOpen && (
        <div
          className={styles.modalOverlay}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setCreateOpen(false);
          }}
        >
          <form className={styles.createDialog} onSubmit={(event) => void handleCreateConversation(event)}>
            <header>
              <div>
                <span className={styles.dialogIcon}><Plus size={19} /></span>
                <div>
                  <h2>گفت‌وگوی تازه</h2>
                  <p>یک فضای گفت‌وگوی محلی بساز.</p>
                </div>
              </div>
              <button type="button" onClick={() => setCreateOpen(false)} aria-label="بستن">
                <X size={18} />
              </button>
            </header>
            <div className={styles.typeChoices}>
              {([
                ["group", "گروه", UsersRound],
                ["channel", "کانال", Megaphone]
              ] as const).map(([type, label, Icon]) => (
                <button
                  type="button"
                  key={type}
                  className={newType === type ? styles.typeChoiceActive : styles.typeChoice}
                  onClick={() => setNewType(type)}
                  aria-pressed={newType === type}
                >
                  <Icon size={17} />
                  {label}
                </button>
              ))}
            </div>
            <label>
              <span>{newType === "group" ? "نام گروه" : "نام کانال"}</span>
              <input
                autoFocus
                value={newName}
                onChange={(event) => setNewName(event.target.value)}
                placeholder={newType === "group" ? "مثلاً گروه مطالعه" : "مثلاً نکته‌های مشاوره"}
                maxLength={70}
              />
            </label>
            <label>
              <span>توضیحات (اختیاری)</span>
              <textarea
                value={newDescription}
                onChange={(event) => setNewDescription(event.target.value)}
                maxLength={180}
                rows={3}
              />
            </label>
            <p className={styles.localNote}>
              گروه‌ها و کانال‌ها فقط برای جستجو در همین مرورگر قابل مشاهده‌اند. برای دسترسی بین دستگاه‌ها، سرور لازم است.
            </p>
            <footer>
              <button type="button" className={styles.cancelButton} onClick={() => setCreateOpen(false)}>انصراف</button>
              <button type="submit" className={styles.createButton} disabled={!newName.trim() || !profile}>
                <Plus size={16} /> ساخت {TYPE_LABELS[newType]}
              </button>
            </footer>
          </form>
        </div>
      )}
      {addContactOpen && (
        <div className={styles.modalOverlay} onMouseDown={(event) => {
          if (event.target === event.currentTarget) setAddContactOpen(false);
        }}>
          <form className={styles.createDialog} onSubmit={(event) => void handleAddContact(event)}>
            <header>
              <div>
                <span className={styles.dialogIcon}><UserPlus size={19} /></span>
                <div>
                  <h2>افزودن مخاطب</h2>
                  <p>کد ۱۰نویسه‌ای پروفایل، نام کاربری مخاطب است.</p>
                </div>
              </div>
              <button type="button" onClick={() => setAddContactOpen(false)} aria-label="بستن">
                <X size={18} />
              </button>
            </header>
            <label>
              <span>کد پروفایل</span>
              <input
                autoFocus
                value={contactCode}
                onChange={(event) => setContactCode(
                  sanitizeCommunityCodeInput(event.target.value)
                )}
                placeholder="۶ رقم + ۴ حرف انگلیسی"
                inputMode="text"
                maxLength={10}
                dir="ltr"
              />
            </label>
            <p className={styles.localNote}>
              برای حریم خصوصی، فقط پروفایل‌هایی که در همین مرورگر ثبت‌نام کرده‌اند قابل افزودن هستند.
            </p>
            <footer>
              <button type="button" className={styles.cancelButton} onClick={() => setAddContactOpen(false)}>انصراف</button>
              <button type="submit" className={styles.createButton} disabled={contactCode.length !== 10 || savingContact}>
                <UserPlus size={16} /> {savingContact ? "در حال افزودن..." : "افزودن مخاطب"}
              </button>
            </footer>
          </form>
        </div>
      )}
      {deleteTarget && (
        <div className={styles.modalOverlay} onMouseDown={(event) => {
          if (event.target === event.currentTarget) setDeleteTarget(null);
        }}>
          <div className={styles.confirmDialog}>
            <span className={styles.dialogIcon}><Trash2 size={19} /></span>
            <h2>حذف این پیام؟</h2>
            <p>این کار پیام و پیوست محلی آن را برای همه اعضای این مرورگر حذف می‌کند.</p>
            <footer>
              <button type="button" className={styles.cancelButton} onClick={() => setDeleteTarget(null)}>انصراف</button>
              <button type="button" className={styles.dangerButton} onClick={() => void handleDeleteMessage()}>حذف پیام</button>
            </footer>
          </div>
        </div>
      )}
      {forwardTarget && (
        <div className={styles.modalOverlay} onMouseDown={(event) => {
          if (event.target === event.currentTarget) setForwardTarget(null);
        }}>
          <div className={styles.forwardDialog}>
            <header>
              <div>
                <span className={styles.dialogIcon}><Forward size={19} /></span>
                <div>
                  <h2>فوروارد پیام</h2>
                  <p>گفت‌وگوی مقصد را انتخاب کن.</p>
                </div>
              </div>
              <button type="button" onClick={() => setForwardTarget(null)} aria-label="بستن">
                <X size={18} />
              </button>
            </header>
            <div className={styles.forwardTargets}>
              {conversations
                .filter((conversation) => conversation.id !== selectedId)
                .map((conversation) => (
                  <button type="button" key={conversation.id} onClick={() => void handleForwardMessage(conversation.id)}>
                    <span className={`${styles.conversationAvatar} ${styles[conversation.type]}`}>
                      <ConversationIcon type={conversation.type} avatarBlob={conversation.avatarBlob} />
                    </span>
                    <span>
                      <strong>{getConversationTitle(conversation)}</strong>
                      <small>{TYPE_LABELS[conversation.type]}</small>
                    </span>
                    <Forward size={15} />
                  </button>
                ))}
              {conversations.filter((conversation) => conversation.id !== selectedId).length === 0 && (
                <p className={styles.forwardEmpty}>گفت‌وگوی دیگری برای فوروارد وجود ندارد.</p>
              )}
            </div>
          </div>
        </div>
      )}
      {adminDialogOpen && selectedConversation && profile && selectedIsAdmin && (
        <ChatAdminDialog
          key={selectedConversation.id}
          conversation={selectedConversation}
          profile={profile}
          profiles={profileDirectory}
          onClose={() => setAdminDialogOpen(false)}
        />
      )}
    </section>
  );
}

function ConversationRow({
  conversation,
  title,
  selected,
  onClick
}: {
  conversation: ChatConversationRecord;
  title: string;
  selected: boolean;
  onClick: () => void;
}) {
  const lastMessage = useLiveQuery(
    () => inkoraDB.chatMessages
      .where("conversationId")
      .equals(conversation.id)
      .sortBy("createdAt")
      .then((items) => items[items.length - 1]),
    [conversation.id, conversation.updatedAt]
  );

  const preview = lastMessage
    ? lastMessage.kind === "video"
      ? "ویدیومسج"
      : lastMessage.kind === "audio"
      ? "پیام صوتی"
      : lastMessage.kind === "file"
        ? `فایل: ${lastMessage.fileName ?? ""}`
        : lastMessage.text
    : conversation.description || TYPE_LABELS[conversation.type];

  return (
    <button
      type="button"
      className={selected ? styles.conversationActive : styles.conversation}
      onClick={onClick}
    >
      <span className={`${styles.conversationAvatar} ${styles[conversation.type]}`}>
        <ConversationIcon type={conversation.type} avatarBlob={conversation.avatarBlob} />
      </span>
      <span className={styles.conversationInfo}>
        <span className={styles.conversationName}>
          <strong>{title}</strong>
          <time>{formatTime(lastMessage?.createdAt ?? conversation.updatedAt)}</time>
        </span>
        <span className={styles.conversationPreview}>{preview}</span>
      </span>
    </button>
  );
}

function ShieldIcon() {
  return <UserRound size={13} />;
}
