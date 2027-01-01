import Dexie, { type Table } from "dexie";

import type { DocumentFolderRecord, DocumentModel } from "../../documents/models/document.types";

import type {
  CollaborationSnapshotRecord,
  MediaBlobRecord,
  AppSettingRecord,
  CommunityAccountRecord,
  CommunityBlockRecord,
  ChatAttachmentRecord,
  ChatConversationRecord,
  ChatMessageRecord,
  ClubRecordingRecord,
  StudyRoomSettingRecord,
  StudySessionRecord,
  CommunityContactRecord,
  CommunityNotificationRecord,
  CommunityProfileRecord,
  ConsultationLinkRecord,
  MorningReportRecord,
  EndOfDayReportRecord,
  ExamQuestionRecord,
  ExamQuestionFolderRecord,
  ExamRecord,
  ExamAttemptRecord,
  ManualExamResultRecord,
  PlanCellRecord,
  PlanColumnRecord,
  PlanRowRecord,
  PlannerActivityLogRecord,
  ReportReviewRecord,
  TaskMoveRequestRecord,
  WeeklyPlanRecord
} from "../models/storage.types";

export class InkoraDatabase extends Dexie {
  documents!: Table<DocumentModel, string>;
  documentFolders!: Table<DocumentFolderRecord, string>;

  media!: Table<MediaBlobRecord, string>;
  clubRecordings!: Table<ClubRecordingRecord, string>;
  studySessions!: Table<StudySessionRecord, string>;
  studyRoomSettings!: Table<StudyRoomSettingRecord, string>;

  settings!: Table<AppSettingRecord, string>;

  collaborationSnapshots!: Table<CollaborationSnapshotRecord, string>;
  communityAccounts!: Table<CommunityAccountRecord, string>;
  communityProfiles!: Table<CommunityProfileRecord, string>;
  communityContacts!: Table<CommunityContactRecord, string>;
  communityBlocks!: Table<CommunityBlockRecord, string>;
  communityNotifications!: Table<CommunityNotificationRecord, string>;
  consultationLinks!: Table<ConsultationLinkRecord, string>;
  chatConversations!: Table<ChatConversationRecord, string>;
  chatMessages!: Table<ChatMessageRecord, string>;
  chatAttachments!: Table<ChatAttachmentRecord, string>;
  weeklyPlans!: Table<WeeklyPlanRecord, string>;
  planColumns!: Table<PlanColumnRecord, string>;
  planRows!: Table<PlanRowRecord, string>;
  planCells!: Table<PlanCellRecord, string>;
  taskMoveRequests!: Table<TaskMoveRequestRecord, string>;
  morningReports!: Table<MorningReportRecord, string>;
  endOfDayReports!: Table<EndOfDayReportRecord, string>;
  examQuestions!: Table<ExamQuestionRecord, string>;
  examQuestionFolders!: Table<ExamQuestionFolderRecord, string>;
  exams!: Table<ExamRecord, string>;
  examAttempts!: Table<ExamAttemptRecord, string>;
  manualExamResults!: Table<ManualExamResultRecord, string>;
  reportReviews!: Table<ReportReviewRecord, string>;
  plannerActivityLogs!: Table<PlannerActivityLogRecord, string>;

  constructor() {
    super("inkora-local");

    this.version(1).stores({
      documents: "id, kind, updatedAt",
      media: "id, documentId, mimeType",
      settings: "key"
    });

    this.version(2).stores({
      documents: "id, kind, updatedAt",
      media: "id, documentId, mimeType",
      settings: "key",
      collaborationSnapshots: "id, documentId, lineageId, revisionId"
    });

    this.version(3).stores({
      documents: "id, kind, updatedAt",
      media: "id, documentId, mimeType",
      settings: "key",
      collaborationSnapshots: "id, documentId, lineageId, revisionId",
      communityProfiles: "id, &canonicalCode, createdAt, role",
      consultationLinks: "id, advisorCodeCanonical, advisorProfileId, studentProfileId, createdAt",
      chatConversations: "id, type, updatedAt",
      chatMessages: "id, conversationId, createdAt",
      chatAttachments: "id, conversationId, createdAt"
    });

    this.version(4).stores({
      documents: "id, kind, updatedAt",
      media: "id, documentId, mimeType",
      settings: "key",
      collaborationSnapshots: "id, documentId, lineageId, revisionId",
      communityAccounts: "id, &normalizedEmail, profileId, createdAt",
      communityProfiles: "id, &canonicalCode, createdAt, role",
      consultationLinks: "id, advisorCodeCanonical, advisorProfileId, studentProfileId, createdAt",
      chatConversations: "id, type, updatedAt, ownerProfileId, *participantProfileIds",
      chatMessages: "id, conversationId, createdAt, senderProfileId",
      chatAttachments: "id, conversationId, createdAt"
    });

    this.version(5).stores({
      documents: "id, kind, updatedAt",
      media: "id, documentId, mimeType",
      settings: "key",
      collaborationSnapshots: "id, documentId, lineageId, revisionId",
      communityAccounts: "id, &normalizedEmail, profileId, createdAt",
      communityProfiles: "id, &canonicalCode, createdAt, role",
      communityContacts: "id, ownerProfileId, contactProfileId, &[ownerProfileId+contactProfileId]",
      consultationLinks: "id, advisorCodeCanonical, advisorProfileId, studentProfileId, createdAt",
      chatConversations: "id, type, updatedAt, ownerProfileId, *participantProfileIds, discoverable",
      chatMessages: "id, conversationId, createdAt, senderProfileId",
      chatAttachments: "id, conversationId, createdAt"
    });

    this.version(6).stores({
      documents: "id, kind, updatedAt",
      media: "id, documentId, mimeType",
      settings: "key",
      collaborationSnapshots: "id, documentId, lineageId, revisionId",
      communityAccounts: "id, &normalizedEmail, profileId, createdAt",
      communityProfiles: "id, &canonicalCode, createdAt, role",
      communityContacts: "id, ownerProfileId, contactProfileId, &[ownerProfileId+contactProfileId]",
      communityBlocks: "id, ownerProfileId, blockedProfileId, &[ownerProfileId+blockedProfileId]",
      communityNotifications: "id, ownerProfileId, [ownerProfileId+createdAt], readAt",
      consultationLinks: "id, advisorCodeCanonical, advisorProfileId, studentProfileId, createdAt",
      chatConversations: "id, type, updatedAt, ownerProfileId, *participantProfileIds, discoverable, &publicSlug, inviteToken",
      chatMessages: "id, conversationId, createdAt, senderProfileId",
      chatAttachments: "id, conversationId, createdAt"
    });

    this.version(7).stores({
      documents: "id, kind, updatedAt",
      media: "id, documentId, mimeType",
      settings: "key",
      collaborationSnapshots: "id, documentId, lineageId, revisionId",
      communityAccounts: "id, &normalizedEmail, profileId, createdAt",
      communityProfiles: "id, &canonicalCode, createdAt, role",
      communityContacts: "id, ownerProfileId, contactProfileId, &[ownerProfileId+contactProfileId]",
      communityBlocks: "id, ownerProfileId, blockedProfileId, &[ownerProfileId+blockedProfileId]",
      communityNotifications: "id, ownerProfileId, [ownerProfileId+createdAt], readAt",
      consultationLinks: "id, advisorCodeCanonical, advisorProfileId, studentProfileId, createdAt",
      chatConversations: "id, type, updatedAt, ownerProfileId, *participantProfileIds, discoverable, &publicSlug, inviteToken",
      chatMessages: "id, conversationId, createdAt, senderProfileId",
      chatAttachments: "id, conversationId, createdAt",
      weeklyPlans: "id, advisorProfileId, studentProfileId, weekId, [advisorProfileId+studentProfileId], [advisorProfileId+studentProfileId+weekId], weekStartIso, updatedAt",
      planColumns: "id, planId, position, createdAt, updatedAt",
      planCells: "id, planId, columnId, rowId, [planId+columnId], [planId+rowId], isTask, isLocked, isCompleted, updatedAt",
      taskMoveRequests: "id, planId, cellId, studentProfileId, advisorProfileId, status, proposedWeekId, createdAt, updatedAt",
      morningReports: "id, advisorProfileId, studentProfileId, reportDateIso, status, [advisorProfileId+studentProfileId+reportDateIso], updatedAt",
      reportReviews: "id, reportId, advisorProfileId, studentProfileId, decision, createdAt",
      plannerActivityLogs: "id, actorProfileId, advisorProfileId, studentProfileId, planId, entityType, entityId, createdAt"
    });

    this.version(8).stores({
      planRows: "id, planId, position, createdAt, updatedAt"
    });

    this.version(9).stores({
      endOfDayReports: "id, advisorProfileId, studentProfileId, planId, reportDateIso, status, [advisorProfileId+studentProfileId+reportDateIso], updatedAt"
    });

    this.version(10).stores({
      examQuestions: "id, advisorProfileId, kind, subject, topic, updatedAt",
      exams: "id, advisorProfileId, studentProfileId, status, createdAt, updatedAt",
      examAttempts: "id, examId, advisorProfileId, studentProfileId, status, deadlineAt, submittedAt, [examId+studentProfileId]",
      manualExamResults: "id, advisorProfileId, studentProfileId, status, submittedAt, [advisorProfileId+studentProfileId]"
    });

    this.version(11).stores({
      examQuestionFolders: "id, advisorProfileId, name, createdAt, updatedAt",
      examQuestions: "id, advisorProfileId, kind, subject, topic, folderId, updatedAt"
    });

    this.version(12).stores({
      documentFolders: "id, name, createdAt, updatedAt",
      documents: "id, kind, folderId, updatedAt"
    });

    this.version(13)
      .stores({
        communityAccounts: "id, &normalizedEmail, profileId, createdAt"
      })
      .upgrade(async (transaction) => {
        await transaction.table("communityAccounts").toCollection().modify((account) => {
          Reflect.deleteProperty(account, "passwordHash");
          Reflect.deleteProperty(account, "passwordSalt");
        });
        await transaction.table("settings").delete("community.sessionAccountId");
      });

    this.version(14).stores({
      clubRecordings: "id, roomId, sessionId, speakerId, createdAt"
    });

    this.version(15).stores({
      studySessions: "id, studentProfileId, cellId, status, createdAt",
      studyRoomSettings: "id, updatedAt"
    });
  }
}

export const inkoraDB = new InkoraDatabase();
