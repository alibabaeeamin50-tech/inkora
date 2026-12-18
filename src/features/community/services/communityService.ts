import { nanoid } from "nanoid";

import { inkoraDB } from "../../storage/db/inkora.db";
import type {
  ChatAttachmentRecord,
  ChatAdminLogEntry,
  ChatAdminSettings,
  ChatConversationRecord,
  ChatConversationType,
  ChatMessageKind,
  ChatMessageRecord,
  ChatLinkContext,
  CommunityAccountRecord,
  CommunityContactRecord,
  CommunityNotificationRecord,
  CommunityProfileRecord,
  ConsultationLinkRecord
} from "../../storage/models/storage.types";
import {
  createCommunityCode,
  isValidCommunityCode,
  normalizeCommunityCode
} from "./communityCode";

export interface CommunityContactWithProfile {
  contact: CommunityContactRecord;
  profile: CommunityProfileRecord;
}

export const CHAT_REACTION_IDS = [
  "like",
  "love",
  "laugh",
  "celebrate",
  "thanks",
  "fire",
  "star",
  "sparkle",
  "check",
  "eyes",
  "rocket",
  "idea",
  "brain",
  "coffee",
  "pizza",
  "music",
  "trophy",
  "crown",
  "shield",
  "smile"
] as const;

export type ChatReactionId = typeof CHAT_REACTION_IDS[number];

const LEGACY_REACTION_IDS: Record<string, ChatReactionId> = {
  "👍": "like",
  "❤️": "love",
  "😂": "laugh",
  "🎉": "celebrate",
  "🙏": "thanks"
};

export const DEFAULT_CHAT_ADMIN_SETTINGS: Required<ChatAdminSettings> = {
  publicSearchable: true,
  requireJoinApproval: false,
  allowMemberInvites: true,
  slowModeSeconds: 0,
  paused: false,
  memberPostingEnabled: true,
  allowFileAttachments: true,
  allowVoiceMessages: true,
  allowReactions: true,
  protectContent: false,
  welcomeMessage: "",
  rules: "",
  bannedWords: [],
  filterExternalLinks: false,
  hideMemberList: false,
  memberCanEditMessages: true,
  memberCanDeleteMessages: true,
  notifyAdminsOnJoin: true,
  autoModerationEnabled: false,
  maxMessageCharacters: 4000
};

export type CommunitySession = {
  account: CommunityAccountRecord;
  profile: CommunityProfileRecord;
};

export interface AuthenticatedCommunityUser {
  id: string;
  email: string;
  displayName: string;
  role: "user" | "admin";
  communityRole: CommunityProfileRecord["role"];
  communityCode?: string;
  createdAt: string;
}

async function createUniqueCode(): Promise<{
  display: string;
  canonical: string;
}> {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const candidate = createCommunityCode();
    const existing = await inkoraDB.communityProfiles
      .where("canonicalCode")
      .equals(candidate.canonical)
      .first();
    if (!existing) return candidate;
  }
  throw new Error("ساخت کد یکتای مشاور ناموفق بود؛ دوباره تلاش کن.");
}

export function normalizeCommunityEmail(email: string): string {
  return email.trim().toLocaleLowerCase("en-US");
}

function hasConversationAdminRights(
  conversation: ChatConversationRecord,
  profileId: string
): boolean {
  return conversation.ownerProfileId === profileId ||
    (!conversation.ownerProfileId && conversation.participantProfileIds?.[0] === profileId) ||
    Boolean(conversation.adminProfileIds?.includes(profileId));
}

function validateChatMessageText(
  text: string,
  settings: Required<ChatAdminSettings>,
  isAdmin: boolean
): void {
  if (text.length > settings.maxMessageCharacters) {
    throw new Error(`پیام نمی‌تواند بیشتر از ${settings.maxMessageCharacters} نویسه باشد.`);
  }
  if (
    !isAdmin &&
    settings.bannedWords.some((word) =>
      word && text.toLocaleLowerCase().includes(word.toLocaleLowerCase())
    )
  ) {
    throw new Error("پیام به‌دلیل واژه‌های محدودشده ارسال نشد.");
  }
  if (!isAdmin && settings.filterExternalLinks && /https?:\/\/\S+/i.test(text)) {
    throw new Error("ارسال لینک در این گفت‌وگو مجاز نیست.");
  }
  if (
    !isAdmin &&
    settings.autoModerationEnabled &&
    /(.)\1{12,}|(?:https?:\/\/\S+\s*){3,}/i.test(text)
  ) {
    throw new Error("پیام به‌عنوان هرزنامه شناسایی شد.");
  }
}

function createAdminLogEntry(
  actorProfileId: string,
  action: string
): ChatAdminLogEntry {
  return { id: nanoid(), actorProfileId, action, createdAt: Date.now() };
}

function createNotification(
  ownerProfileId: string,
  kind: CommunityNotificationRecord["kind"],
  title: string,
  body: string,
  conversationId?: string
): CommunityNotificationRecord {
  return {
    id: nanoid(),
    ownerProfileId,
    kind,
    title,
    body,
    conversationId,
    createdAt: Date.now()
  };
}

export async function createCommunitySession(
  user: AuthenticatedCommunityUser
): Promise<CommunitySession> {
  const normalizedEmail = normalizeCommunityEmail(user.email);
  const parsedCreatedAt = Date.parse(user.createdAt);
  const createdAt = Number.isFinite(parsedCreatedAt) ? parsedCreatedAt : Date.now();

  return inkoraDB.transaction(
    "rw",
    inkoraDB.communityAccounts,
    inkoraDB.communityProfiles,
    inkoraDB.consultationLinks,
    async () => {
      const existingAccount = await inkoraDB.communityAccounts
        .where("normalizedEmail")
        .equals(normalizedEmail)
        .first();
      const accountByProfile = existingAccount
        ? undefined
        : await inkoraDB.communityAccounts
            .where("profileId")
            .equals(user.id)
            .first();
      const account = existingAccount ?? accountByProfile ?? {
        id: user.id,
        normalizedEmail,
        profileId: user.id,
        createdAt
      };
      const profileId = account.profileId;
      const existingProfile = await inkoraDB.communityProfiles.get(profileId);
      let profile: CommunityProfileRecord;
      if (existingProfile) {
        const code = user.communityCode && isValidCommunityCode(user.communityCode)
          ? user.communityCode
          : isValidCommunityCode(existingProfile.code)
            ? existingProfile.code
            : (await createUniqueCode()).display;
        const canonicalCode = normalizeCommunityCode(code);
        if (code !== existingProfile.code) {
          if (existingProfile.role === "advisor") {
            await inkoraDB.consultationLinks
              .where("advisorCodeCanonical")
              .equals(existingProfile.canonicalCode)
              .modify({ advisorCode: code, advisorCodeCanonical: canonicalCode });
          } else {
            await inkoraDB.consultationLinks
              .where("studentProfileId")
              .equals(profileId)
              .modify({ studentCode: code });
          }
        }
        profile = {
          ...existingProfile,
          name: user.displayName,
          code,
          canonicalCode,
          role: user.communityRole
        };
      } else {
        const code = user.communityCode && isValidCommunityCode(user.communityCode)
          ? { display: user.communityCode, canonical: normalizeCommunityCode(user.communityCode) }
          : await createUniqueCode();
        profile = {
          id: profileId,
          name: user.displayName,
          code: code.display,
          canonicalCode: code.canonical,
          role: user.communityRole,
          createdAt
        };
      }
      const syncedAccount = {
        ...account,
        normalizedEmail,
        profileId,
        createdAt: account.createdAt || createdAt
      };
      await inkoraDB.communityProfiles.put(profile);
      await inkoraDB.communityAccounts.put(syncedAccount);
      return { account: syncedAccount, profile };
    }
  );
}

export async function updateCommunityProfileName(
  profileId: string,
  name: string
): Promise<void> {
  const cleanName = name.trim();
  if (!cleanName) throw new Error("نام نمی‌تواند خالی باشد.");
  await inkoraDB.transaction(
    "rw",
    inkoraDB.communityProfiles,
    inkoraDB.consultationLinks,
    async () => {
      const profile = await inkoraDB.communityProfiles.get(profileId);
      if (!profile) throw new Error("پروفایل محلی پیدا نشد.");
      await inkoraDB.communityProfiles.update(profileId, { name: cleanName });
      if (profile.role === "student") {
        await inkoraDB.consultationLinks
          .where("studentProfileId")
          .equals(profileId)
          .modify({ studentName: cleanName });
      }
      if (profile.role === "advisor") {
        await inkoraDB.consultationLinks
          .where("advisorProfileId")
          .equals(profileId)
          .modify({ advisorName: cleanName });
      }
    }
  );
}

export async function getCommunityNotifications(
  profileId: string
): Promise<CommunityNotificationRecord[]> {
  const notifications = await inkoraDB.communityNotifications
    .where("ownerProfileId")
    .equals(profileId)
    .toArray();
  return notifications.sort((left, right) => right.createdAt - left.createdAt);
}

export async function markCommunityNotificationRead(
  notificationId: string,
  profileId: string
): Promise<void> {
  const notification = await inkoraDB.communityNotifications.get(notificationId);
  if (!notification || notification.ownerProfileId !== profileId) {
    throw new Error("این اعلان پیدا نشد.");
  }
  await inkoraDB.communityNotifications.update(notificationId, {
    readAt: Date.now()
  });
}

export async function markAllCommunityNotificationsRead(
  profileId: string
): Promise<void> {
  const readAt = Date.now();
  await inkoraDB.communityNotifications
    .where("ownerProfileId")
    .equals(profileId)
    .modify((notification) => {
      if (notification.readAt === undefined) notification.readAt = readAt;
    });
}

export async function getBlockedProfileIds(
  profileId: string
): Promise<string[]> {
  const blocks = await inkoraDB.communityBlocks
    .where("ownerProfileId")
    .equals(profileId)
    .toArray();
  return blocks.map((block) => block.blockedProfileId);
}

export async function hasCommunityBlockBetweenProfiles(
  firstProfileId: string,
  secondProfileId: string
): Promise<boolean> {
  const [firstBlocksSecond, secondBlocksFirst] = await Promise.all([
    inkoraDB.communityBlocks
      .where("[ownerProfileId+blockedProfileId]")
      .equals([firstProfileId, secondProfileId])
      .first(),
    inkoraDB.communityBlocks
      .where("[ownerProfileId+blockedProfileId]")
      .equals([secondProfileId, firstProfileId])
      .first()
  ]);
  return Boolean(firstBlocksSecond || secondBlocksFirst);
}

export async function blockCommunityProfile(
  ownerProfileId: string,
  blockedProfileId: string
): Promise<void> {
  if (ownerProfileId === blockedProfileId) {
    throw new Error("نمی‌توانی خودت را مسدود کنی.");
  }
  await inkoraDB.transaction(
    "rw",
    inkoraDB.communityProfiles,
    inkoraDB.communityBlocks,
    async () => {
      const [owner, blocked] = await Promise.all([
        inkoraDB.communityProfiles.get(ownerProfileId),
        inkoraDB.communityProfiles.get(blockedProfileId)
      ]);
      if (!owner || !blocked) throw new Error("پروفایل پیدا نشد.");
      const existing = await inkoraDB.communityBlocks
        .where("[ownerProfileId+blockedProfileId]")
        .equals([ownerProfileId, blockedProfileId])
        .first();
      if (existing) return;
      await inkoraDB.communityBlocks.add({
        id: nanoid(),
        ownerProfileId,
        blockedProfileId,
        createdAt: Date.now()
      });
    }
  );
}

export async function unblockCommunityProfile(
  ownerProfileId: string,
  blockedProfileId: string
): Promise<void> {
  const existing = await inkoraDB.communityBlocks
    .where("[ownerProfileId+blockedProfileId]")
    .equals([ownerProfileId, blockedProfileId])
    .first();
  if (existing) await inkoraDB.communityBlocks.delete(existing.id);
}

export async function addContactByCode(
  ownerProfileId: string,
  codeInput: string
): Promise<CommunityContactWithProfile> {
  const canonicalCode = normalizeCommunityCode(codeInput);
  if (!isValidCommunityCode(canonicalCode)) {
    throw new Error("کد پروفایل باید شامل ۶ رقم انگلیسی و ۴ حرف انگلیسی باشد.");
  }

  return inkoraDB.transaction(
    "rw",
    inkoraDB.communityAccounts,
    inkoraDB.communityProfiles,
    inkoraDB.communityContacts,
    async () => {
      const owner = await inkoraDB.communityProfiles.get(ownerProfileId);
      if (!owner) throw new Error("پروفایل شما پیدا نشد.");

      const contactProfile = await inkoraDB.communityProfiles
        .where("canonicalCode")
        .equals(canonicalCode)
        .first();
      if (!contactProfile) throw new Error("حسابی با این کد در این مرورگر پیدا نشد.");
      if (contactProfile.id === ownerProfileId) {
        throw new Error("نمی‌توانی خودت را به مخاطبین اضافه کنی.");
      }

      const account = await inkoraDB.communityAccounts
        .where("profileId")
        .equals(contactProfile.id)
        .first();
      if (!account) throw new Error("این کد به حساب فعالی تعلق ندارد.");

      const existing = await inkoraDB.communityContacts
        .where("[ownerProfileId+contactProfileId]")
        .equals([ownerProfileId, contactProfile.id])
        .first();
      if (existing) throw new Error("این مخاطب از قبل اضافه شده است.");

      const contact: CommunityContactRecord = {
        id: nanoid(),
        ownerProfileId,
        contactProfileId: contactProfile.id,
        usernameCode: contactProfile.code,
        createdAt: Date.now()
      };
      await inkoraDB.communityContacts.add(contact);
      return { contact, profile: contactProfile };
    }
  );
}

export async function getContactsForProfile(
  profileId: string
): Promise<CommunityContactWithProfile[]> {
  const contacts = await inkoraDB.communityContacts
    .where("ownerProfileId")
    .equals(profileId)
    .toArray();
  const resolved = await Promise.all(
    contacts.map(async (contact) => {
      const profile = await inkoraDB.communityProfiles.get(
        contact.contactProfileId
      );
      return profile ? { contact, profile } : null;
    })
  );
  return resolved.filter(
    (entry): entry is CommunityContactWithProfile => entry !== null
  );
}

export async function openPrivateConversation(
  firstProfileId: string,
  secondProfileId: string
): Promise<ChatConversationRecord> {
  if (firstProfileId === secondProfileId) {
    throw new Error("برای گفت‌وگوی خصوصی یک مخاطب دیگر انتخاب کن.");
  }

  return inkoraDB.transaction(
    "rw",
    inkoraDB.communityProfiles,
    inkoraDB.communityBlocks,
    inkoraDB.chatConversations,
    async () => {
      const [firstProfile, secondProfile] = await Promise.all([
        inkoraDB.communityProfiles.get(firstProfileId),
        inkoraDB.communityProfiles.get(secondProfileId)
      ]);
      if (!firstProfile || !secondProfile) {
        throw new Error("پروفایل مخاطب پیدا نشد.");
      }
      const [firstBlocksSecond, secondBlocksFirst] = await Promise.all([
        inkoraDB.communityBlocks
          .where("[ownerProfileId+blockedProfileId]")
          .equals([firstProfileId, secondProfileId])
          .first(),
        inkoraDB.communityBlocks
          .where("[ownerProfileId+blockedProfileId]")
          .equals([secondProfileId, firstProfileId])
          .first()
      ]);
      if (firstBlocksSecond || secondBlocksFirst) {
        throw new Error("گفت‌وگوی خصوصی با این مخاطب مسدود شده است.");
      }

      const directConversations = await inkoraDB.chatConversations
        .where("type")
        .equals("direct")
        .toArray();
      const existing = directConversations.find((conversation) =>
        [firstProfileId, secondProfileId].every((id) =>
          conversation.participantProfileIds?.includes(id)
        )
      );
      const now = Date.now();
      if (existing) {
        const participantProfileIds = Array.from(
          new Set([
            ...(existing.participantProfileIds ?? []),
            firstProfileId,
            secondProfileId
          ])
        );
        await inkoraDB.chatConversations.update(existing.id, {
          participantProfileIds,
          updatedAt: now
        });
        return { ...existing, participantProfileIds, updatedAt: now };
      }

      const conversation: ChatConversationRecord = {
        id: nanoid(),
        ownerProfileId: firstProfileId,
        participantProfileIds: [firstProfileId, secondProfileId],
        discoverable: false,
        name: secondProfile.name,
        type: "direct",
        description:
          secondProfile.role === "advisor" ? "مشاور" : "محصل",
        createdAt: now,
        updatedAt: now
      };
      await inkoraDB.chatConversations.add(conversation);
      return conversation;
    }
  );
}

export async function sendQuickContextMessage(input: {
  senderProfileId: string;
  senderName: string;
  recipientProfileId: string;
  context: ChatLinkContext;
}): Promise<ChatConversationRecord> {
  const conversation = await openPrivateConversation(input.senderProfileId, input.recipientProfileId);
  await sendChatMessage({
    conversationId: conversation.id,
    senderProfileId: input.senderProfileId,
    senderName: input.senderName,
    kind: "text",
    text: `سلام، دربارهٔ «${input.context.title}» با شما پیام می‌دهم.`,
    linkContext: input.context
  });
  return conversation;
}

export async function joinChatConversation(
  conversationId: string,
  profileId: string,
  via: "public" | "invite" = "public"
): Promise<"joined" | "requested" | "already-member"> {
  return inkoraDB.transaction(
    "rw",
    inkoraDB.communityProfiles,
    inkoraDB.communityNotifications,
    inkoraDB.chatConversations,
    async () => {
      const [profile, conversation] = await Promise.all([
        inkoraDB.communityProfiles.get(profileId),
        inkoraDB.chatConversations.get(conversationId)
      ]);
      if (!profile || !conversation) {
        throw new Error("گروه یا کانال پیدا نشد.");
      }
      if (conversation.type === "direct") {
        throw new Error("این گفت‌وگو عمومی نیست.");
      }

      if (via === "public" && conversation.visibility === "private" && !conversation.participantProfileIds?.includes(profileId)) {
        throw new Error("این فضا خصوصی است؛ برای پیوستن، لینک دعوت خصوصی لازم است.");
      }
      if (via === "public" && conversation.visibility === "public" && !conversation.publicSlug && !conversation.participantProfileIds?.includes(profileId)) {
        throw new Error("برای این فضا لینک عمومی فعال نیست.");
      }

      if (conversation.participantProfileIds?.includes(profileId)) {
        return "already-member";
      }
      const adminSettings = {
        ...DEFAULT_CHAT_ADMIN_SETTINGS,
        ...conversation.adminSettings
      };
      if (conversation.bannedProfileIds?.includes(profileId)) {
        throw new Error("این پروفایل از پیوستن به گفت‌وگو منع شده است.");
      }
      if (via === "invite" && !adminSettings.allowMemberInvites) {
        throw new Error("لینک‌های دعوت برای این گفت‌وگو غیرفعال هستند.");
      }
      if (
        adminSettings.requireJoinApproval &&
        !hasConversationAdminRights(conversation, profileId)
      ) {
        if (conversation.pendingJoinProfileIds?.includes(profileId)) {
          return "requested";
        }
        const pendingJoinProfileIds = Array.from(
          new Set([...(conversation.pendingJoinProfileIds ?? []), profileId])
        );
        await inkoraDB.chatConversations.update(conversationId, {
          pendingJoinProfileIds,
          updatedAt: Date.now()
        });
        const recipients = Array.from(
          new Set([
            ...(conversation.adminProfileIds ?? []),
            ...(conversation.ownerProfileId ? [conversation.ownerProfileId] : [])
          ])
        ).filter((recipientId) => recipientId !== profileId);
        if (recipients.length) {
          await inkoraDB.communityNotifications.bulkAdd(
            recipients.map((recipientId) =>
              createNotification(
                recipientId,
                "join-request",
                "درخواست پیوستن",
                `یک کاربر برای پیوستن به «${conversation.name}» درخواست داده است.`,
                conversationId
              )
            )
          );
        }
        return "requested";
      }

      const participantProfileIds = Array.from(
        new Set([...(conversation.participantProfileIds ?? []), profileId])
      );
      await inkoraDB.chatConversations.update(conversationId, {
        participantProfileIds,
        updatedAt: Date.now()
      });
      if (adminSettings.notifyAdminsOnJoin) {
        const recipients = Array.from(
          new Set([
            ...(conversation.adminProfileIds ?? []),
            ...(conversation.ownerProfileId ? [conversation.ownerProfileId] : [])
          ])
        ).filter((recipientId) => recipientId !== profileId);
        if (recipients.length) {
          await inkoraDB.communityNotifications.bulkAdd(
            recipients.map((recipientId) =>
              createNotification(
                recipientId,
                "member-joined",
                "عضو جدید",
                `یک کاربر به «${conversation.name}» پیوست.`,
                conversationId
              )
            )
          );
        }
      }
      const welcome = [
        adminSettings.welcomeMessage.trim(),
        adminSettings.rules.trim() ? `قوانین: ${adminSettings.rules.trim()}` : ""
      ].filter(Boolean).join("\n\n");
      if (profile && welcome) {
        await inkoraDB.communityNotifications.add(
          createNotification(
            profileId,
            "admin",
            `به ${conversation.name} خوش آمدی`,
            welcome,
            conversationId
          )
        );
      }
      return "joined";
    }
  );
}

export async function createConversation(
  name: string,
  type: ChatConversationType,
  ownerProfileId: string,
  description = ""
): Promise<ChatConversationRecord> {
  const cleanName = name.trim();
  if (!cleanName) throw new Error("نام گفت‌وگو را وارد کن.");
  const owner = await inkoraDB.communityProfiles.get(ownerProfileId);
  if (!owner) throw new Error("پروفایل صاحب گفت‌وگو پیدا نشد.");
  const now = Date.now();
  const conversation: ChatConversationRecord = {
    id: nanoid(),
    ownerProfileId,
    participantProfileIds: [ownerProfileId],
    adminProfileIds: [],
    pendingJoinProfileIds: [],
    bannedProfileIds: [],
    mutedProfileIds: [],
    discoverable: false,
    inviteToken: type === "direct" ? undefined : nanoid(16),
    visibility: type === "direct" ? undefined : "private",
    adminSettings: {
      ...DEFAULT_CHAT_ADMIN_SETTINGS,
      memberPostingEnabled: type !== "channel"
    },
    adminLog: [],
    name: cleanName,
    type,
    description: description.trim(),
    createdAt: now,
    updatedAt: now
  };
  await inkoraDB.chatConversations.add(conversation);
  return conversation;
}

export async function updateConversationDetails(input: {
  conversationId: string;
  actorProfileId: string;
  name: string;
  description: string;
}): Promise<void> {
  const name = input.name.trim();
  if (!name || name.length > 70) throw new Error("نام گفت‌وگو باید بین ۱ تا ۷۰ نویسه باشد.");
  if (input.description.trim().length > 180) {
    throw new Error("توضیحات نمی‌تواند بیشتر از ۱۸۰ نویسه باشد.");
  }
  await inkoraDB.transaction("rw", inkoraDB.chatConversations, async () => {
    const conversation = await inkoraDB.chatConversations.get(input.conversationId);
    if (!conversation) throw new Error("گفت‌وگو پیدا نشد.");
    if (!hasConversationAdminRights(conversation, input.actorProfileId)) {
      throw new Error("فقط مدیر گفت‌وگو می‌تواند اطلاعات را تغییر دهد.");
    }
    const log = [
      ...(conversation.adminLog ?? []),
      createAdminLogEntry(input.actorProfileId, "اطلاعات گفت‌وگو به‌روزرسانی شد")
    ].slice(-100);
    await inkoraDB.chatConversations.update(input.conversationId, {
      name,
      description: input.description.trim(),
      updatedAt: Date.now(),
      adminLog: log
    });
  });
}

export async function updateChatAdminSettings(input: {
  conversationId: string;
  actorProfileId: string;
  settings: Partial<ChatAdminSettings>;
}): Promise<void> {
  await inkoraDB.transaction("rw", inkoraDB.chatConversations, async () => {
    const conversation = await inkoraDB.chatConversations.get(input.conversationId);
    if (!conversation) throw new Error("گفت‌وگو پیدا نشد.");
    if (!hasConversationAdminRights(conversation, input.actorProfileId)) {
      throw new Error("فقط مدیر گفت‌وگو می‌تواند تنظیمات را تغییر دهد.");
    }
    const settings = {
      ...DEFAULT_CHAT_ADMIN_SETTINGS,
      ...conversation.adminSettings,
      ...input.settings
    };
    if (![0, 5, 10, 30, 60, 120].includes(settings.slowModeSeconds)) {
      throw new Error("مقدار حالت آهسته معتبر نیست.");
    }
    if (
      !Number.isInteger(settings.maxMessageCharacters) ||
      settings.maxMessageCharacters < 100 ||
      settings.maxMessageCharacters > 10000
    ) {
      throw new Error("حد پیام باید بین ۱۰۰ تا ۱۰۰۰۰ نویسه باشد.");
    }
    const bannedWords = settings.bannedWords
      .map((word) => word.trim().toLocaleLowerCase())
      .filter(Boolean)
      .slice(0, 50);
    const log = [
      ...(conversation.adminLog ?? []),
      createAdminLogEntry(input.actorProfileId, "تنظیمات مدیریتی تغییر کرد")
    ].slice(-100);
    await inkoraDB.chatConversations.update(input.conversationId, {
      adminSettings: { ...settings, bannedWords },
      discoverable: settings.publicSearchable,
      updatedAt: Date.now(),
      adminLog: log
    });
  });
}

export async function saveChatAdminConfiguration(input: {
  conversationId: string;
  actorProfileId: string;
  name: string;
  description: string;
  publicSlug: string;
  visibility: "public" | "private";
  avatarBlob?: Blob;
  settings: Required<ChatAdminSettings>;
}): Promise<void> {
  const name = input.name.trim();
  const description = input.description.trim();
  const publicSlug = input.publicSlug.trim().toLocaleLowerCase().replace(/^@/, "");
  if (!name || name.length > 70) throw new Error("نام گفت‌وگو باید بین ۱ تا ۷۰ نویسه باشد.");
  if (description.length > 180) throw new Error("توضیحات نمی‌تواند بیشتر از ۱۸۰ نویسه باشد.");
  if (input.visibility === "public" && !input.publicSlug.trim()) {
    throw new Error("برای عمومی‌کردن گروه یا کانال، نام لینک عمومی را تعیین کنید.");
  }
  if (input.avatarBlob && (!input.avatarBlob.type.startsWith("image/") || input.avatarBlob.size > 4 * 1024 * 1024)) {
    throw new Error("تصویر باید از نوع عکس و کوچک‌تر از ۴ مگابایت باشد.");
  }
  if (
    input.visibility === "public" && publicSlug &&
    !/^[a-z0-9](?:[a-z0-9-]{1,30}[a-z0-9])$/.test(publicSlug)
  ) {
    throw new Error("لینک عمومی باید ۳ تا ۳۲ نویسه انگلیسی، عدد یا خط تیره باشد.");
  }
  if (![0, 5, 10, 30, 60, 120].includes(input.settings.slowModeSeconds)) {
    throw new Error("مقدار حالت آهسته معتبر نیست.");
  }
  if (
    !Number.isInteger(input.settings.maxMessageCharacters) ||
    input.settings.maxMessageCharacters < 100 ||
    input.settings.maxMessageCharacters > 10000
  ) {
    throw new Error("حد پیام باید بین ۱۰۰ تا ۱۰۰۰۰ نویسه باشد.");
  }

  await inkoraDB.transaction("rw", inkoraDB.chatConversations, async () => {
    const conversation = await inkoraDB.chatConversations.get(input.conversationId);
    if (!conversation || conversation.type === "direct") {
      throw new Error("تنظیمات مدیریتی فقط برای گروه یا کانال است.");
    }
    if (!hasConversationAdminRights(conversation, input.actorProfileId)) {
      throw new Error("فقط مدیر گفت‌وگو می‌تواند تنظیمات را تغییر دهد.");
    }
    if (input.visibility === "public" && publicSlug) {
      const duplicate = await inkoraDB.chatConversations
        .where("publicSlug")
        .equals(publicSlug)
        .first();
      if (duplicate && duplicate.id !== conversation.id) {
        throw new Error("این لینک قبلاً استفاده شده است.");
      }
    }
    const settings = {
      ...DEFAULT_CHAT_ADMIN_SETTINGS,
      ...input.settings,
      bannedWords: input.settings.bannedWords
        .map((word) => word.trim().toLocaleLowerCase())
        .filter(Boolean)
        .slice(0, 50)
    };
    if (input.visibility === "private") settings.publicSearchable = false;
    const savedPublicSlug = input.visibility === "public" ? publicSlug : "";
    await inkoraDB.chatConversations.update(input.conversationId, {
      name,
      description,
      publicSlug: savedPublicSlug || undefined,
      visibility: input.visibility,
      avatarBlob: input.avatarBlob,
      avatarMimeType: input.avatarBlob?.type,
      discoverable: input.visibility === "public" && settings.publicSearchable,
      adminSettings: settings,
      updatedAt: Date.now(),
      adminLog: [
        ...(conversation.adminLog ?? []),
        createAdminLogEntry(input.actorProfileId, "تنظیمات مدیریتی ذخیره شد")
      ].slice(-100)
    });
  });
}

export async function setConversationPublicSlug(input: {
  conversationId: string;
  actorProfileId: string;
  slug: string;
}): Promise<void> {
  const slug = input.slug.trim().toLocaleLowerCase().replace(/^@/, "");
  if (slug && !/^[a-z0-9](?:[a-z0-9-]{1,30}[a-z0-9])$/.test(slug)) {
    throw new Error("لینک عمومی باید ۳ تا ۳۲ نویسه انگلیسی، عدد یا خط تیره باشد.");
  }
  await inkoraDB.transaction("rw", inkoraDB.chatConversations, async () => {
    const conversation = await inkoraDB.chatConversations.get(input.conversationId);
    if (!conversation || conversation.type === "direct") {
      throw new Error("لینک عمومی فقط برای گروه یا کانال است.");
    }
    if (!hasConversationAdminRights(conversation, input.actorProfileId)) {
      throw new Error("فقط مدیر می‌تواند لینک عمومی را تغییر دهد.");
    }
    if (slug) {
      const duplicate = await inkoraDB.chatConversations
        .where("publicSlug")
        .equals(slug)
        .first();
      if (duplicate && duplicate.id !== conversation.id) {
        throw new Error("این لینک قبلاً استفاده شده است.");
      }
    }
    const log = [
      ...(conversation.adminLog ?? []),
      createAdminLogEntry(input.actorProfileId, slug ? "لینک عمومی تغییر کرد" : "لینک عمومی حذف شد")
    ].slice(-100);
    await inkoraDB.chatConversations.update(input.conversationId, {
      publicSlug: slug || undefined,
      visibility: slug ? "public" : "private",
      discoverable: Boolean(slug && (conversation.adminSettings?.publicSearchable ?? true)),
      updatedAt: Date.now(),
      adminLog: log
    });
  });
}

export async function rotateConversationInvite(
  conversationId: string,
  actorProfileId: string
): Promise<string> {
  return inkoraDB.transaction("rw", inkoraDB.chatConversations, async () => {
    const conversation = await inkoraDB.chatConversations.get(conversationId);
    if (!conversation || conversation.type === "direct") {
      throw new Error("لینک دعوت فقط برای گروه یا کانال است.");
    }
    if (!hasConversationAdminRights(conversation, actorProfileId)) {
      throw new Error("فقط مدیر می‌تواند لینک دعوت را تغییر دهد.");
    }
    const inviteToken = nanoid(20);
    const log = [
      ...(conversation.adminLog ?? []),
      createAdminLogEntry(actorProfileId, "لینک دعوت بازنشانی شد")
    ].slice(-100);
    await inkoraDB.chatConversations.update(conversationId, {
      inviteToken,
      updatedAt: Date.now(),
      adminLog: log
    });
    return inviteToken;
  });
}

export async function setConversationAdminRole(input: {
  conversationId: string;
  actorProfileId: string;
  targetProfileId: string;
  isAdmin: boolean;
}): Promise<void> {
  await inkoraDB.transaction("rw", inkoraDB.chatConversations, async () => {
    const conversation = await inkoraDB.chatConversations.get(input.conversationId);
    if (!conversation) throw new Error("گفت‌وگو پیدا نشد.");
    if (!hasConversationAdminRights(conversation, input.actorProfileId)) {
      throw new Error("فقط مدیر می‌تواند نقش مدیر را تغییر دهد.");
    }
    if (input.targetProfileId === conversation.ownerProfileId) {
      throw new Error("نقش مالک قابل تغییر نیست.");
    }
    if (!conversation.participantProfileIds?.includes(input.targetProfileId)) {
      throw new Error("این پروفایل عضو گفت‌وگو نیست.");
    }
    const adminProfileIds = new Set(conversation.adminProfileIds ?? []);
    if (input.isAdmin) adminProfileIds.add(input.targetProfileId);
    else adminProfileIds.delete(input.targetProfileId);
    const log = [
      ...(conversation.adminLog ?? []),
      createAdminLogEntry(
        input.actorProfileId,
        input.isAdmin ? "مدیر جدید تعیین شد" : "نقش مدیر برداشته شد"
      )
    ].slice(-100);
    await inkoraDB.chatConversations.update(input.conversationId, {
      adminProfileIds: Array.from(adminProfileIds),
      updatedAt: Date.now(),
      adminLog: log
    });
  });
}

export async function moderateConversationMember(input: {
  conversationId: string;
  actorProfileId: string;
  targetProfileId: string;
  action: "kick" | "ban" | "unban" | "mute" | "unmute";
}): Promise<void> {
  await inkoraDB.transaction(
    "rw",
    inkoraDB.chatConversations,
    inkoraDB.communityNotifications,
    async () => {
      const conversation = await inkoraDB.chatConversations.get(input.conversationId);
      if (!conversation) throw new Error("گفت‌وگو پیدا نشد.");
      if (!hasConversationAdminRights(conversation, input.actorProfileId)) {
        throw new Error("فقط مدیر می‌تواند اعضا را مدیریت کند.");
      }
      if (
        input.targetProfileId === conversation.ownerProfileId ||
        input.targetProfileId === input.actorProfileId
      ) {
        throw new Error("نمی‌توانی مالک یا خودت را از گروه حذف کنی.");
      }
      const participants = new Set(conversation.participantProfileIds ?? []);
      const banned = new Set(conversation.bannedProfileIds ?? []);
      const muted = new Set(conversation.mutedProfileIds ?? []);
      const pending = new Set(conversation.pendingJoinProfileIds ?? []);
      if (input.action === "kick" || input.action === "ban") {
        participants.delete(input.targetProfileId);
        muted.delete(input.targetProfileId);
        pending.delete(input.targetProfileId);
        if (input.action === "ban") banned.add(input.targetProfileId);
      } else if (input.action === "unban") {
        banned.delete(input.targetProfileId);
      } else if (input.action === "mute") {
        muted.add(input.targetProfileId);
      } else {
        muted.delete(input.targetProfileId);
      }
      const actionLabel = {
        kick: "عضو اخراج شد",
        ban: "عضو مسدود شد",
        unban: "محدودیت عضویت برداشته شد",
        mute: "عضو بی‌صدا شد",
        unmute: "محدودیت سکوت برداشته شد"
      }[input.action];
      await inkoraDB.chatConversations.update(input.conversationId, {
        participantProfileIds: Array.from(participants),
        bannedProfileIds: Array.from(banned),
        mutedProfileIds: Array.from(muted),
        pendingJoinProfileIds: Array.from(pending),
        updatedAt: Date.now(),
        adminLog: [
          ...(conversation.adminLog ?? []),
          createAdminLogEntry(input.actorProfileId, actionLabel)
        ].slice(-100)
      });
      await inkoraDB.communityNotifications.add(
        createNotification(
          input.targetProfileId,
          "admin",
          "تغییر وضعیت عضویت",
          `وضعیت شما در «${conversation.name}» تغییر کرد.`,
          input.conversationId
        )
      );
    }
  );
}

export async function respondToConversationJoinRequest(input: {
  conversationId: string;
  actorProfileId: string;
  targetProfileId: string;
  approve: boolean;
}): Promise<void> {
  await inkoraDB.transaction(
    "rw",
    inkoraDB.chatConversations,
    inkoraDB.communityNotifications,
    async () => {
      const conversation = await inkoraDB.chatConversations.get(input.conversationId);
      if (!conversation) throw new Error("گفت‌وگو پیدا نشد.");
      if (!hasConversationAdminRights(conversation, input.actorProfileId)) {
        throw new Error("فقط مدیر می‌تواند درخواست عضویت را بررسی کند.");
      }
      if (!conversation.pendingJoinProfileIds?.includes(input.targetProfileId)) {
        throw new Error("درخواست پیوستن پیدا نشد.");
      }
      if (
        input.approve &&
        conversation.bannedProfileIds?.includes(input.targetProfileId)
      ) {
        throw new Error("این پروفایل از پیوستن به گفت‌وگو منع شده است.");
      }
      const pendingJoinProfileIds = conversation.pendingJoinProfileIds.filter(
        (id) => id !== input.targetProfileId
      );
      const participantProfileIds = new Set(conversation.participantProfileIds ?? []);
      if (input.approve) participantProfileIds.add(input.targetProfileId);
      await inkoraDB.chatConversations.update(input.conversationId, {
        pendingJoinProfileIds,
        participantProfileIds: Array.from(participantProfileIds),
        updatedAt: Date.now(),
        adminLog: [
          ...(conversation.adminLog ?? []),
          createAdminLogEntry(
            input.actorProfileId,
            input.approve ? "درخواست عضویت تأیید شد" : "درخواست عضویت رد شد"
          )
        ].slice(-100)
      });
      await inkoraDB.communityNotifications.add(
        createNotification(
          input.targetProfileId,
          "admin",
          input.approve ? "درخواست عضویت پذیرفته شد" : "درخواست عضویت رد شد",
          input.approve
            ? `درخواست عضویت شما در «${conversation.name}» تأیید شد.`
            : `درخواست عضویت شما در «${conversation.name}» رد شد.`,
          input.conversationId
        )
      );
    }
  );
}

export async function pinConversationMessage(input: {
  conversationId: string;
  actorProfileId: string;
  messageId?: string;
}): Promise<void> {
  await inkoraDB.transaction("rw", inkoraDB.chatConversations, inkoraDB.chatMessages, async () => {
    const conversation = await inkoraDB.chatConversations.get(input.conversationId);
    if (!conversation || !hasConversationAdminRights(conversation, input.actorProfileId)) {
      throw new Error("فقط مدیر می‌تواند پیام را سنجاق کند.");
    }
    if (input.messageId) {
      const message = await inkoraDB.chatMessages.get(input.messageId);
      if (!message || message.conversationId !== input.conversationId) {
        throw new Error("پیام برای سنجاق پیدا نشد.");
      }
    }
    await inkoraDB.chatConversations.update(input.conversationId, {
      pinnedMessageId: input.messageId,
      updatedAt: Date.now(),
      adminLog: [
        ...(conversation.adminLog ?? []),
        createAdminLogEntry(
          input.actorProfileId,
          input.messageId ? "پیام سنجاق شد" : "پیام سنجاق‌شده برداشته شد"
        )
      ].slice(-100)
    });
  });
}

export async function sendChatMessage(input: {
  conversationId: string;
  senderProfileId: string;
  senderName: string;
  kind: ChatMessageKind;
  text?: string;
  replyToMessageId?: string;
  file?: Blob;
  files?: File[];
  fileName?: string;
  forwardedFromName?: string;
  forwardedFromMessageId?: string;
  linkContext?: ChatLinkContext;
}): Promise<ChatMessageRecord> {
  const conversation = await inkoraDB.chatConversations.get(
    input.conversationId
  );
  if (!conversation) throw new Error("این گفت‌وگو پیدا نشد.");
  const settings = {
    ...DEFAULT_CHAT_ADMIN_SETTINGS,
    ...conversation.adminSettings
  };
  const senderIsAdmin = hasConversationAdminRights(
    conversation,
    input.senderProfileId
  );
  if (
    conversation.ownerProfileId &&
    !conversation.participantProfileIds?.includes(input.senderProfileId)
  ) {
    throw new Error("این پروفایل عضو گفت‌وگو نیست.");
  }
  if (conversation.bannedProfileIds?.includes(input.senderProfileId)) {
    throw new Error("دسترسی این پروفایل به گفت‌وگو مسدود شده است.");
  }
  if (conversation.mutedProfileIds?.includes(input.senderProfileId) && !senderIsAdmin) {
    throw new Error("ارسال پیام برای این پروفایل موقتاً محدود شده است.");
  }
  if (settings.paused && !senderIsAdmin) {
    throw new Error("ارسال پیام در این گفت‌وگو موقتاً متوقف شده است.");
  }
  if (
    conversation.type === "channel" &&
    !settings.memberPostingEnabled &&
    !senderIsAdmin
  ) {
    throw new Error("فقط مدیران می‌توانند در این کانال پیام بگذارند.");
  }
  if (input.kind === "file" && !settings.allowFileAttachments && !senderIsAdmin) {
    throw new Error("ارسال فایل در این گفت‌وگو غیرفعال است.");
  }
  if ((input.kind === "audio" || input.kind === "video") && !settings.allowVoiceMessages && !senderIsAdmin) {
    throw new Error("ارسال پیام صوتی در این گفت‌وگو غیرفعال است.");
  }
  const text = input.text?.trim() ?? "";
  if (input.kind === "text" && !text) {
    throw new Error("پیام خالی را نمی‌توان فرستاد.");
  }
  validateChatMessageText(text, settings, senderIsAdmin);
  const files = input.files?.length
    ? input.files.map((file) => ({ blob: file, name: file.name, type: file.type }))
    : input.file
      ? [{ blob: input.file, name: input.fileName ?? "attachment", type: input.file.type }]
      : [];
  if (input.kind !== "text" && files.length === 0) {
    throw new Error("فایل پیوست برای این پیام موجود نیست.");
  }
  const repliedMessage = input.replyToMessageId
    ? await inkoraDB.chatMessages.get(input.replyToMessageId)
    : undefined;
  if (
    input.replyToMessageId &&
    (!repliedMessage ||
      repliedMessage.conversationId !== input.conversationId)
  ) {
    throw new Error("پیام موردنظر برای پاسخ پیدا نشد.");
  }
  const replyToText = repliedMessage
    ? repliedMessage.text ||
      (repliedMessage.kind === "audio"
        ? "پیام صوتی"
        : `فایل: ${repliedMessage.fileName ?? ""}`)
    : undefined;

  return inkoraDB.transaction(
    "rw",
    inkoraDB.chatMessages,
    inkoraDB.chatAttachments,
    inkoraDB.communityNotifications,
    inkoraDB.chatConversations,
    inkoraDB.communityBlocks,
    async () => {
      const now = Date.now();
      if (conversation.type === "direct") {
        const otherProfileId = conversation.participantProfileIds?.find(
          (id) => id !== input.senderProfileId
        );
        if (otherProfileId) {
          const [senderBlocked, recipientBlocked] = await Promise.all([
            inkoraDB.communityBlocks
              .where("[ownerProfileId+blockedProfileId]")
              .equals([input.senderProfileId, otherProfileId])
              .first(),
            inkoraDB.communityBlocks
              .where("[ownerProfileId+blockedProfileId]")
              .equals([otherProfileId, input.senderProfileId])
              .first()
          ]);
          if (senderBlocked || recipientBlocked) {
            throw new Error("ارسال پیام به‌دلیل مسدود بودن یکی از دو پروفایل ممکن نیست.");
          }
        }
      }
      if (settings.slowModeSeconds > 0 && !senderIsAdmin) {
        const previousMessage = await inkoraDB.chatMessages
          .where("conversationId")
          .equals(input.conversationId)
          .toArray()
          .then((items) =>
            items
              .sort((left, right) => right.createdAt - left.createdAt)
              .find((item) => item.senderProfileId === input.senderProfileId)
          );
        if (
          previousMessage &&
          now - previousMessage.createdAt < settings.slowModeSeconds * 1000
        ) {
          throw new Error("حالت آهسته فعال است؛ چند لحظه صبر کن.");
        }
      }
      const attachments: ChatAttachmentRecord[] = files.map((file, index) => ({
        id: nanoid(),
        conversationId: input.conversationId,
        fileName: file.name?.trim() || (index === 0 ? input.fileName?.trim() : undefined) || "attachment",
        mimeType: file.type || "application/octet-stream",
        blob: file.blob,
        createdAt: now
      }));
      if (attachments.length) await inkoraDB.chatAttachments.bulkAdd(attachments);
      const attachment = attachments[0];

      const message: ChatMessageRecord = {
        id: nanoid(),
        conversationId: input.conversationId,
        senderProfileId: input.senderProfileId,
        senderName: input.senderName,
        kind: input.kind,
        text,
        replyToMessageId: repliedMessage?.id,
        replyToSenderName: repliedMessage?.senderName,
        replyToText,
        forwardedFromName: input.forwardedFromName,
        forwardedFromMessageId: input.forwardedFromMessageId,
        linkContext: input.linkContext,
        attachmentId: attachment?.id,
        attachmentIds: attachments.length > 1 ? attachments.map(({ id }) => id) : undefined,
        fileName: attachment?.fileName,
        mimeType: attachment?.mimeType,
        createdAt: now
      };
      await inkoraDB.chatMessages.add(message);
      await inkoraDB.chatConversations.update(input.conversationId, {
        updatedAt: message.createdAt
      });
      const recipients = (conversation.participantProfileIds ?? []).filter(
        (profileId) => profileId !== input.senderProfileId
      );
      if (recipients.length) {
        const notifications = [];
        for (const recipientId of recipients) {
          if (conversation.type === "direct") {
            const [recipientBlocksSender, senderBlocksRecipient] = await Promise.all([
              inkoraDB.communityBlocks
                .where("[ownerProfileId+blockedProfileId]")
                .equals([recipientId, input.senderProfileId])
                .first(),
              inkoraDB.communityBlocks
                .where("[ownerProfileId+blockedProfileId]")
                .equals([input.senderProfileId, recipientId])
                .first()
            ]);
            if (recipientBlocksSender || senderBlocksRecipient) continue;
          }
          notifications.push(
            createNotification(
              recipientId,
              "message",
              conversation.type === "direct" ? input.senderName : conversation.name,
              input.kind === "video"
                ? "ویدیومسج"
                : input.kind === "audio"
                ? "پیام صوتی"
                : input.kind === "file"
                  ? `فایل: ${input.fileName ?? ""}`
                  : text.slice(0, 120),
              input.conversationId
            )
          );
        }
        if (notifications.length) {
          await inkoraDB.communityNotifications.bulkAdd(notifications);
        }
      }
      return message;
    }
  );
}

export async function editChatMessage(
  messageId: string,
  profileId: string,
  textInput: string
): Promise<void> {
  const text = textInput.trim();
  if (!text) throw new Error("پیام خالی را نمی‌توان ذخیره کرد.");
  await inkoraDB.transaction(
    "rw",
    inkoraDB.chatMessages,
    inkoraDB.chatConversations,
    async () => {
      const message = await inkoraDB.chatMessages.get(messageId);
      if (!message) throw new Error("پیام پیدا نشد.");
      const conversation = await inkoraDB.chatConversations.get(message.conversationId);
      if (!conversation) throw new Error("گفت‌وگو پیدا نشد.");
      if (message.senderProfileId !== profileId) {
        throw new Error("فقط فرستنده می‌تواند پیام را ویرایش کند.");
      }
      const settings = {
        ...DEFAULT_CHAT_ADMIN_SETTINGS,
        ...conversation.adminSettings
      };
      const isAdmin = hasConversationAdminRights(conversation, profileId);
      validateChatMessageText(text, settings, isAdmin);
      if (
        settings.memberCanEditMessages === false &&
        !isAdmin
      ) {
        throw new Error("ویرایش پیام برای اعضا غیرفعال است.");
      }
      if (message.kind !== "text") {
        throw new Error("فعلاً فقط پیام متنی قابل ویرایش است.");
      }
      const editedAt = Date.now();
      await inkoraDB.chatMessages.update(messageId, { text, editedAt });
      await inkoraDB.chatConversations.update(message.conversationId, {
        updatedAt: editedAt
      });
    }
  );
}

export async function deleteChatMessage(
  messageId: string,
  profileId: string
): Promise<void> {
  await inkoraDB.transaction(
    "rw",
    inkoraDB.chatMessages,
    inkoraDB.chatAttachments,
    inkoraDB.chatConversations,
    async () => {
      const message = await inkoraDB.chatMessages.get(messageId);
      if (!message) throw new Error("پیام پیدا نشد.");
      const conversation = await inkoraDB.chatConversations.get(message.conversationId);
      if (!conversation) throw new Error("گفت‌وگو پیدا نشد.");
      if (message.senderProfileId !== profileId) {
        throw new Error("فقط فرستنده می‌تواند پیام را حذف کند.");
      }
      if (
        conversation.adminSettings?.memberCanDeleteMessages === false &&
        !hasConversationAdminRights(conversation, profileId)
      ) {
        throw new Error("حذف پیام برای اعضا غیرفعال است.");
      }
      await inkoraDB.chatMessages.delete(messageId);
      const attachmentIds = message.attachmentIds ?? (message.attachmentId ? [message.attachmentId] : []);
      if (attachmentIds.length) await inkoraDB.chatAttachments.bulkDelete(attachmentIds);
      await inkoraDB.chatConversations.update(message.conversationId, {
        updatedAt: Date.now()
      });
    }
  );
}

export async function toggleChatReaction(
  messageId: string,
  profileId: string,
  reactionId: ChatReactionId
): Promise<void> {
  if (!CHAT_REACTION_IDS.includes(reactionId)) {
    throw new Error("این واکنش پشتیبانی نمی‌شود.");
  }

  await inkoraDB.transaction(
    "rw",
    inkoraDB.chatMessages,
    inkoraDB.chatConversations,
    async () => {
      const message = await inkoraDB.chatMessages.get(messageId);
      if (!message) throw new Error("پیام پیدا نشد.");
      const conversation = await inkoraDB.chatConversations.get(message.conversationId);
      if (!conversation) throw new Error("این گفت‌وگو پیدا نشد.");
      if (
        conversation.ownerProfileId &&
        !conversation.participantProfileIds?.includes(profileId)
      ) {
        throw new Error("این پروفایل عضو گفت‌وگو نیست.");
      }
      const settings = {
        ...DEFAULT_CHAT_ADMIN_SETTINGS,
        ...conversation.adminSettings
      };
      if (!settings.allowReactions && !hasConversationAdminRights(conversation, profileId)) {
        throw new Error("واکنش‌ها در این گفت‌وگو غیرفعال هستند.");
      }

      const reactions: Record<string, string[]> = {};
      Object.entries(message.reactions ?? {}).forEach(([key, profileIds]) => {
        const canonicalKey = LEGACY_REACTION_IDS[key] ?? key;
        reactions[canonicalKey] = Array.from(
          new Set([...(reactions[canonicalKey] ?? []), ...profileIds])
        );
      });
      const profileIds = reactions[reactionId] ?? [];
      reactions[reactionId] = profileIds.includes(profileId)
        ? profileIds.filter((id) => id !== profileId)
        : [...profileIds, profileId];
      if (reactions[reactionId].length === 0) delete reactions[reactionId];
      await inkoraDB.chatMessages.update(messageId, {
        reactions: Object.keys(reactions).length ? reactions : undefined
      });
    }
  );
}

export async function forwardChatMessage(input: {
  messageId: string;
  targetConversationId: string;
  profileId: string;
  senderName: string;
}): Promise<ChatMessageRecord> {
  const message = await inkoraDB.chatMessages.get(input.messageId);
  if (!message) throw new Error("پیام یا گفت‌وگوی مقصد پیدا نشد.");
  const [sourceConversation, targetConversation] = await Promise.all([
    inkoraDB.chatConversations.get(message.conversationId),
    inkoraDB.chatConversations.get(input.targetConversationId)
  ]);
  if (!sourceConversation || !targetConversation) {
    throw new Error("پیام یا گفت‌وگوی مقصد پیدا نشد.");
  }
  if (
    sourceConversation.ownerProfileId &&
    !sourceConversation.participantProfileIds?.includes(input.profileId)
  ) {
    throw new Error("این پروفایل عضو گفت‌وگوی مبدأ نیست.");
  }
  if (
    sourceConversation.adminSettings?.protectContent &&
    !hasConversationAdminRights(sourceConversation, input.profileId)
  ) {
    throw new Error("فوروارد محتوا در این گفت‌وگو غیرفعال است.");
  }
  const attachmentIds = message.attachmentIds ?? (message.attachmentId ? [message.attachmentId] : []);
  const attachments = await Promise.all(attachmentIds.map((id) => inkoraDB.chatAttachments.get(id)));
  if (attachments.some((attachment) => !attachment)) {
    throw new Error("پیوست پیام پیدا نشد.");
  }
  return sendChatMessage({
    conversationId: input.targetConversationId,
    senderProfileId: input.profileId,
    senderName: input.senderName,
    kind: message.kind,
    text: message.text,
    files: attachments.filter((item): item is ChatAttachmentRecord => Boolean(item)).map((item) => new File([item.blob], item.fileName, { type: item.mimeType })),
    fileName: attachments[0]?.fileName ?? message.fileName,
    forwardedFromName: message.senderName,
    forwardedFromMessageId: message.id
  });
}

export async function getConsultationLinksForAdvisor(
  canonicalCode: string
): Promise<ConsultationLinkRecord[]> {
  const links = await inkoraDB.consultationLinks
    .where("advisorCodeCanonical")
    .equals(canonicalCode)
    .toArray();
  return links.sort((left, right) => right.createdAt - left.createdAt);
}

export async function getConsultationLinkForStudent(
  profileId: string
): Promise<ConsultationLinkRecord | undefined> {
  return inkoraDB.consultationLinks
    .where("studentProfileId")
    .equals(profileId)
    .first();
}

