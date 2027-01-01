import type { DocumentModel } from "../../documents/models/document.types";

export interface MediaBlobRecord {
  id: string;

  documentId: string;

  mimeType: string;

  fileName: string;

  blob: Blob;

  createdAt: number;
}

export interface ClubRecordingRecord {
  id: string;
  roomId: string;
  sessionId: string;
  speakerId: string;
  speakerName: string;
  roomTitle: string;
  mimeType: string;
  blob: Blob;
  durationMs: number;
  createdAt: number;
}

export interface StudySessionRecord {
  id: string;
  studentProfileId: string;
  cellId: string;
  mode: "countdown" | "pomodoro25" | "pomodoro45";
  plannedSeconds: number;
  elapsedSeconds: number;
  status: "active" | "paused" | "completed" | "stopped";
  createdAt: number;
  updatedAt: number;
  endedAt?: number;
}

export interface StudyRoomSettingRecord {
  id: string;
  backgroundImage?: Blob;
  backgroundMimeType?: string;
  updatedAt: number;
}

export interface CollaborationSnapshotRecord {
  id: string;
  documentId: string;
  lineageId: string;
  revisionId: string;
  document: DocumentModel;
}

export interface AppSettingRecord {
  key: string;

  value: unknown;

  updatedAt: number;
}

export type CommunityProfileRole = "advisor" | "student";

export interface CommunityAccountRecord {
  id: string;
  normalizedEmail: string;
  profileId: string;
  createdAt: number;
}

export interface CommunityProfileRecord {
  id: string;
  name: string;
  code: string;
  canonicalCode: string;
  role: CommunityProfileRole;
  createdAt: number;
}

export interface ConsultationLinkRecord {
  id: string;
  advisorProfileId?: string;
  advisorName?: string;
  advisorCode: string;
  advisorCodeCanonical: string;
  studentProfileId: string;
  studentName: string;
  studentCode: string;
  createdAt: number;
}

export interface CommunityContactRecord {
  id: string;
  ownerProfileId: string;
  contactProfileId: string;
  usernameCode: string;
  createdAt: number;
}

export interface CommunityBlockRecord {
  id: string;
  ownerProfileId: string;
  blockedProfileId: string;
  createdAt: number;
}

export type CommunityNotificationKind =
  | "message"
  | "member-joined"
  | "join-request"
  | "exam"
  | "exam-result"
  | "exam-submission"
  | "manual-exam-result"
  | "manual-exam-review"
  | "admin";

export interface CommunityNotificationRecord {
  id: string;
  ownerProfileId: string;
  conversationId?: string;
  examId?: string;
  kind: CommunityNotificationKind;
  title: string;
  body: string;
  createdAt: number;
  readAt?: number;
}

export interface ChatAdminSettings {
  publicSearchable?: boolean;
  requireJoinApproval?: boolean;
  allowMemberInvites?: boolean;
  slowModeSeconds?: number;
  paused?: boolean;
  memberPostingEnabled?: boolean;
  allowFileAttachments?: boolean;
  allowVoiceMessages?: boolean;
  allowReactions?: boolean;
  protectContent?: boolean;
  welcomeMessage?: string;
  rules?: string;
  bannedWords?: string[];
  filterExternalLinks?: boolean;
  hideMemberList?: boolean;
  memberCanEditMessages?: boolean;
  memberCanDeleteMessages?: boolean;
  notifyAdminsOnJoin?: boolean;
  autoModerationEnabled?: boolean;
  maxMessageCharacters?: number;
}

export interface ChatAdminLogEntry {
  id: string;
  actorProfileId: string;
  action: string;
  createdAt: number;
}

export type ChatConversationType = "direct" | "group" | "channel";

export interface ChatConversationRecord {
  id: string;
  ownerProfileId?: string;
  participantProfileIds?: string[];
  discoverable?: boolean;
  publicSlug?: string;
  inviteToken?: string;
  visibility?: "public" | "private";
  avatarBlob?: Blob;
  avatarMimeType?: string;
  adminProfileIds?: string[];
  pendingJoinProfileIds?: string[];
  bannedProfileIds?: string[];
  mutedProfileIds?: string[];
  pinnedMessageId?: string;
  adminSettings?: ChatAdminSettings;
  adminLog?: ChatAdminLogEntry[];
  name: string;
  type: ChatConversationType;
  description: string;
  createdAt: number;
  updatedAt: number;
}

export type ChatMessageKind = "text" | "file" | "audio" | "video";

export interface ChatLinkContext {
  sourceType: "plan-cell" | "morning-report" | "end-of-day-report";
  sourceId: string;
  title: string;
  subtitle?: string;
}

export interface ChatMessageRecord {
  id: string;
  conversationId: string;
  senderProfileId?: string;
  senderName: string;
  kind: ChatMessageKind;
  text: string;
  replyToMessageId?: string;
  replyToSenderName?: string;
  replyToText?: string;
  forwardedFromName?: string;
  forwardedFromMessageId?: string;
  linkContext?: ChatLinkContext;
  editedAt?: number;
  reactions?: Record<string, string[]>;
  attachmentId?: string;
  attachmentIds?: string[];
  fileName?: string;
  mimeType?: string;
  createdAt: number;
}

export interface ChatAttachmentRecord {
  id: string;
  conversationId: string;
  fileName: string;
  mimeType: string;
  blob: Blob;
  createdAt: number;
}

export type PlannerCellAnimation =
  | "none"
  | "gentle-pulse"
  | "gentle-bounce"
  | "gentle-glow";

export type PlannerTextAlign = "right" | "center" | "left";

export interface PlannerTextStyle {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  fontSize?: number;
  color?: string;
  align?: PlannerTextAlign;
}

export interface WeeklyPlanRecord {
  id: string;
  advisorProfileId: string;
  studentProfileId: string;
  weekId: string;
  weekStartIso: string;
  weekEndIso: string;
  persianWeekLabel: string;
  createdAt: number;
  updatedAt: number;
}

export interface PlanColumnRecord {
  id: string;
  planId: string;
  title: string;
  position: number;
  persianDayDate?: string;
  isoDate?: string;
  dayIndex?: number;
  createdAt: number;
  updatedAt: number;
}

export interface PlanRowRecord {
  id: string;
  planId: string;
  title: string;
  position: number;
  createdAt: number;
  updatedAt: number;
}

export interface PlanCellRecord {
  id: string;
  planId: string;
  columnId: string;
  rowId: string;
  title: string;
  description: string;
  isTask: boolean;
  isCompleted: boolean;
  isLocked: boolean;
  highlight: string;
  iconName?: string;
  iconColor?: string;
  iconAnimation?: PlannerCellAnimation;
  iconSize?: number;
  iconPosition?: "start" | "center" | "end";
  textStyle?: PlannerTextStyle;
  actualStudySeconds?: number;
  createdAt: number;
  updatedAt: number;
}

export type TaskMoveRequestStatus = "pending" | "approved" | "rejected";

export interface TaskMoveRequestRecord {
  id: string;
  planId: string;
  cellId: string;
  studentProfileId: string;
  advisorProfileId: string;
  proposedColumnId: string;
  proposedRowId: string;
  proposedWeekId?: string;
  note: string;
  status: TaskMoveRequestStatus;
  reviewedAt?: number;
  reviewNote?: string;
  createdAt: number;
  updatedAt: number;
}

export type MorningReportStatus =
  | "not-submitted"
  | "submitted"
  | "approved"
  | "rejected";

export interface MorningReportRecord {
  id: string;
  advisorProfileId: string;
  studentProfileId: string;
  reportDateIso: string;
  persianDateLabel: string;
  status: MorningReportStatus;
  body: string;
  submittedAt?: number;
  reviewedAt?: number;
  reviewNote?: string;
  createdAt: number;
  updatedAt: number;
}

export type EndOfDayReportStatus = "submitted" | "approved" | "rejected";

export type StudentSatisfaction = "excellent" | "good" | "okay" | "difficult";

export interface CompletedTaskSnapshot {
  cellId: string;
  title: string;
  dayTitle: string;
  timeTitle: string;
  studySeconds?: number;
}

export interface EndOfDayReportRecord {
  id: string;
  remoteReportId?: string;
  advisorProfileId: string;
  studentProfileId: string;
  planId: string;
  reportDateIso: string;
  persianDateLabel: string;
  testCount: number;
  writtenQuestionCount: number;
  satisfaction: StudentSatisfaction;
  weakness: string;
  completedTasks: CompletedTaskSnapshot[];
  totalStudySeconds?: number;
  examResults?: ExamResultSnapshot[];
  voiceNote?: Blob;
  voiceMimeType?: string;
  voiceDurationMs?: number;
  status: EndOfDayReportStatus;
  reviewNote?: string;
  submittedAt: number;
  reviewedAt?: number;
  createdAt: number;
  updatedAt: number;
}

export interface ExamResultSnapshot {
  examId: string;
  title: string;
  questionCount: number;
  percent: number;
  correctCount?: number;
  wrongCount?: number;
  blankCount?: number;
  recordedAt: number;
  reportDateIso?: string;
}

export type ExamQuestionKind = "multiple-choice" | "true-false" | "written";

export interface ExamChoiceRecord {
  id: string;
  text: string;
}

export interface ExamQuestionRecord {
  id: string;
  advisorProfileId: string;
  kind: ExamQuestionKind;
  prompt: string;
  imageBlob?: Blob;
  imageMimeType?: string;
  choices: ExamChoiceRecord[];
  correctChoiceId?: string;
  points: number;
  subject: string;
  topic: string;
  tags: string[];
  folderId?: string;
  createdAt: number;
  updatedAt: number;
}

export interface ExamQuestionFolderRecord {
  id: string;
  advisorProfileId: string;
  name: string;
  createdAt: number;
  updatedAt: number;
}

export type ExamStatus = "assigned" | "closed";
export interface ExamRecord {
  id: string;
  advisorProfileId: string;
  studentProfileId: string;
  title: string;
  instructions: string;
  questionIds: string[];
  deliveryMode?: "interactive" | "image-sheet";
  answerSheetLayout?: Array<{
    kind: "multiple-choice" | "true-false" | "short-answer" | "long-answer" | "fill-blanks";
    kinds?: Array<"multiple-choice" | "true-false" | "short-answer" | "long-answer" | "fill-blanks">;
    optionCount?: number; points?: number; prompt?: string; shortAnswerParts?: number;
    shortAnswerLines?: 1 | 2; shortAnswerPlacement?: "below" | "beside"; longAnswerLines?: number;
    answerLineStyle?: "solid" | "dashed" | "none"; blankCount?: number;
  }>;
  sourceImagePages?: Blob[];
  durationMinutes: number;
  status: ExamStatus;
  createdAt: number;
  updatedAt: number;
}

export type ExamAttemptStatus = "in-progress" | "submitted" | "graded";
export interface ExamAttemptRecord {
  id: string;
  examId: string;
  advisorProfileId: string;
  studentProfileId: string;
  status: ExamAttemptStatus;
  startedAt: number;
  deadlineAt: number;
  submittedAt?: number;
  answers: Record<string, string>;
  imageResponseBlob?: Blob;
  imageResponseName?: string;
  imageResponseMimeType?: string;
  objectivePointsEarned: number;
  correctCount?: number;
  wrongCount?: number;
  blankCount?: number;
  writtenPointsEarned?: number;
  totalPointsEarned?: number;
  totalPointsPossible: number;
  percent?: number;
  reviewNote?: string;
  reviewedAt?: number;
  autoSubmitted?: boolean;
  createdAt: number;
  updatedAt: number;
}

export type ManualExamResultStatus = "submitted" | "approved" | "rejected";
export interface ManualExamResultRecord {
  id: string;
  advisorProfileId: string;
  studentProfileId: string;
  examTitle: string;
  questionCount: number;
  correctCount: number;
  wrongCount: number;
  blankCount: number;
  percent: number;
  note: string;
  status: ManualExamResultStatus;
  submittedAt: number;
  reviewedAt?: number;
  reviewNote?: string;
  createdAt: number;
  updatedAt: number;
}

export interface ReportReviewRecord {
  id: string;
  reportId: string;
  advisorProfileId: string;
  studentProfileId: string;
  decision: "approved" | "rejected";
  note: string;
  createdAt: number;
}

export interface PlannerActivityLogRecord {
  id: string;
  actorProfileId: string;
  advisorProfileId: string;
  studentProfileId: string;
  planId?: string;
  entityType:
    | "plan"
    | "column"
    | "cell"
    | "task"
    | "move-request"
    | "morning-report"
    | "end-of-day-report";
  entityId: string;
  action: string;
  details?: string;
  createdAt: number;
}
