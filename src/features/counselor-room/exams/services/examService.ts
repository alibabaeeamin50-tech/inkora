import { nanoid } from "nanoid";

import { inkoraDB } from "../../../storage/db/inkora.db";
import type {
  CommunityProfileRecord,
  ExamAttemptRecord,
  ExamQuestionRecord,
  ExamQuestionKind,
  ExamQuestionFolderRecord,
  ExamRecord,
  ExamResultSnapshot,
  ManualExamResultRecord
} from "../../../storage/models/storage.types";
import { getAnswerSheetQuestionKinds } from "../../../answer-sheets/answerSheetPdf";
import { getPersianToday } from "../../weekly-planner/utils/persianWeek";

function requireAdvisor(profile: CommunityProfileRecord) {
  if (profile.role !== "advisor") throw new Error("این کار فقط برای مشاور امکان‌پذیر است.");
}
function requireStudent(profile: CommunityProfileRecord) {
  if (profile.role !== "student") throw new Error("این کار فقط برای محصل امکان‌پذیر است.");
}

async function verifyLink(advisorProfileId: string, studentProfileId: string) {
  const link = await inkoraDB.consultationLinks.where("studentProfileId").equals(studentProfileId).first();
  if (!link || link.advisorProfileId !== advisorProfileId) throw new Error("این محصل به مشاور انتخاب‌شده متصل نیست.");
}

function addNotification(ownerProfileId: string, kind: "exam" | "exam-result" | "exam-submission" | "manual-exam-result" | "manual-exam-review", title: string, body: string, examId?: string) {
  return inkoraDB.communityNotifications.add({
    id: nanoid(), ownerProfileId, kind, title, body, examId, createdAt: Date.now()
  });
}

function getTehranIsoDate(timestamp: number): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric", month: "2-digit", day: "2-digit", timeZone: "Asia/Tehran"
  }).formatToParts(new Date(timestamp));
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export async function saveExamQuestion(input: {
  advisor: CommunityProfileRecord;
  id?: string;
  kind: ExamQuestionKind;
  prompt: string;
  imageBlob?: Blob;
  choices?: Array<{ id: string; text: string }>;
  correctChoiceId?: string;
  points: number;
  subject: string;
  topic: string;
  tags: string[];
  folderId?: string;
}): Promise<ExamQuestionRecord> {
  requireAdvisor(input.advisor);
  const prompt = input.prompt.trim();
  if (!prompt && !input.imageBlob) throw new Error("متن یا تصویر سؤال را وارد کنید.");
  if (input.imageBlob && (!input.imageBlob.type.startsWith("image/") || input.imageBlob.size > 10 * 1024 * 1024)) throw new Error("تصویر سؤال باید از نوع عکس و حداکثر ۱۰ مگابایت باشد.");
  if (input.kind === "written" && (!Number.isInteger(input.points) || input.points < 1 || input.points > 100)) throw new Error("بارم سؤال تشریحی باید بین ۱ تا ۱۰۰ باشد.");
  const choices = input.kind === "true-false"
    ? [{ id: "true", text: "درست" }, { id: "false", text: "نادرست" }]
    : input.kind === "multiple-choice"
      ? (input.choices ?? []).map((choice) => ({ ...choice, text: choice.text.trim() })).filter((choice) => choice.text)
      : [];
  if (input.kind === "multiple-choice" && (choices.length < 2 || choices.length > 6)) throw new Error("سؤال چهارگزینه‌ای باید بین ۲ تا ۶ گزینه داشته باشد.");
  if (input.kind !== "written" && !choices.some(({ id }) => id === input.correctChoiceId)) throw new Error("پاسخ درست را مشخص کنید.");
  if (input.folderId) {
    const folder = await inkoraDB.examQuestionFolders.get(input.folderId);
    if (!folder || folder.advisorProfileId !== input.advisor.id) throw new Error("پوشهٔ انتخاب‌شده معتبر نیست.");
  }
  const now = Date.now();
  const question: ExamQuestionRecord = {
    id: input.id ?? nanoid(), advisorProfileId: input.advisor.id, kind: input.kind,
    prompt, imageBlob: input.imageBlob, imageMimeType: input.imageBlob?.type,
    choices, correctChoiceId: input.kind === "written" ? undefined : input.correctChoiceId,
    points: input.kind === "written" ? input.points : 1, subject: input.subject.trim(), topic: input.topic.trim(),
    tags: Array.from(new Set(input.tags.map((tag) => tag.trim()).filter(Boolean))).slice(0, 20), folderId: input.folderId,
    createdAt: input.id ? (await inkoraDB.examQuestions.get(input.id))?.createdAt ?? now : now,
    updatedAt: now
  };
  await inkoraDB.examQuestions.put(question);
  return question;
}

export async function createExamQuestionFolder(advisor: CommunityProfileRecord, name: string): Promise<ExamQuestionFolderRecord> {
  requireAdvisor(advisor);
  const cleanName = name.trim().slice(0, 48);
  if (!cleanName) throw new Error("نام پوشه را وارد کنید.");
  const existing = (await inkoraDB.examQuestionFolders.where("advisorProfileId").equals(advisor.id).toArray())
    .find((folder) => folder.name.toLocaleLowerCase() === cleanName.toLocaleLowerCase());
  if (existing) throw new Error("پوشه‌ای با این نام وجود دارد.");
  const now = Date.now();
  const folder = { id: nanoid(), advisorProfileId: advisor.id, name: cleanName, createdAt: now, updatedAt: now };
  await inkoraDB.examQuestionFolders.add(folder);
  return folder;
}

export async function moveExamQuestionToFolder(advisor: CommunityProfileRecord, questionId: string, folderId?: string) {
  requireAdvisor(advisor);
  const question = await inkoraDB.examQuestions.get(questionId);
  if (!question || question.advisorProfileId !== advisor.id) throw new Error("سؤال پیدا نشد.");
  if (folderId) {
    const folder = await inkoraDB.examQuestionFolders.get(folderId);
    if (!folder || folder.advisorProfileId !== advisor.id) throw new Error("پوشه پیدا نشد.");
  }
  await inkoraDB.examQuestions.update(questionId, { folderId, updatedAt: Date.now() });
}

export async function deleteExamQuestionFolder(advisor: CommunityProfileRecord, folderId: string) {
  requireAdvisor(advisor);
  const folder = await inkoraDB.examQuestionFolders.get(folderId);
  if (!folder || folder.advisorProfileId !== advisor.id) throw new Error("پوشه پیدا نشد.");
  await inkoraDB.transaction("rw", inkoraDB.examQuestionFolders, inkoraDB.examQuestions, async () => {
    const questions = await inkoraDB.examQuestions.where("folderId").equals(folderId).toArray();
    await Promise.all(questions.map((question) => inkoraDB.examQuestions.update(question.id, { folderId: undefined, updatedAt: Date.now() })));
    await inkoraDB.examQuestionFolders.delete(folderId);
  });
}

export async function deleteExamQuestion(advisor: CommunityProfileRecord, questionId: string) {
  requireAdvisor(advisor);
  const question = await inkoraDB.examQuestions.get(questionId);
  if (!question || question.advisorProfileId !== advisor.id) throw new Error("سؤال پیدا نشد.");
  const exams = await inkoraDB.exams.where("advisorProfileId").equals(advisor.id).toArray();
  const affectedExams = exams.filter((exam) => exam.questionIds.includes(questionId));
  for (const exam of affectedExams) {
    const attempts = await inkoraDB.examAttempts.where("examId").equals(exam.id).toArray();
    if (exam.status === "assigned" || attempts.some((attempt) => attempt.status !== "graded")) {
      throw new Error("این سؤال در آزمون فعال یا در انتظار تصحیح است و فعلاً قابل حذف نیست.");
    }
  }
  await inkoraDB.examQuestions.delete(questionId);
}

export async function createExam(input: {
  advisor: CommunityProfileRecord;
  student: CommunityProfileRecord;
  title: string;
  instructions: string;
  questionIds: string[];
  durationMinutes: number;
}): Promise<ExamRecord> {
  requireAdvisor(input.advisor);
  if (input.student.role !== "student") throw new Error("آزمون فقط برای محصل ساخته می‌شود.");
  await verifyLink(input.advisor.id, input.student.id);
  const title = input.title.trim();
  const questionIds = Array.from(new Set(input.questionIds));
  if (!title) throw new Error("نام آزمون را وارد کنید.");
  if (!questionIds.length) throw new Error("حداقل یک سؤال برای آزمون انتخاب کنید.");
  if (!Number.isInteger(input.durationMinutes) || input.durationMinutes < 1 || input.durationMinutes > 240) throw new Error("زمان آزمون باید بین ۱ تا ۲۴۰ دقیقه باشد.");
  const questions = await inkoraDB.examQuestions.bulkGet(questionIds);
  if (questions.some((question) => !question || question.advisorProfileId !== input.advisor.id)) throw new Error("یکی از سؤال‌ها در بانک این مشاور وجود ندارد.");
  const now = Date.now();
  const exam: ExamRecord = {
    id: nanoid(), advisorProfileId: input.advisor.id, studentProfileId: input.student.id,
    title, instructions: input.instructions.trim(), questionIds,
    durationMinutes: input.durationMinutes, status: "assigned", createdAt: now, updatedAt: now
  };
  await inkoraDB.exams.add(exam);
  await addNotification(input.student.id, "exam", "آزمون جدید برای شما", `${title} · ${input.durationMinutes} دقیقه · برای شروع وارد اتاق مشاوره شوید.`, exam.id);
  return exam;
}

export async function createImageBasedExam(input: {
  advisor: CommunityProfileRecord; student: CommunityProfileRecord; title: string; instructions: string;
  durationMinutes: number; pages: Blob[]; layout: NonNullable<ExamRecord["answerSheetLayout"]>;
}): Promise<ExamRecord> {
  requireAdvisor(input.advisor);
  if (input.student.role !== "student") throw new Error("آزمون فقط برای محصل ساخته می‌شود.");
  await verifyLink(input.advisor.id, input.student.id);
  const title = input.title.trim();
  if (!title) throw new Error("نام آزمون را وارد کنید.");
  if (!Number.isInteger(input.durationMinutes) || input.durationMinutes < 1 || input.durationMinutes > 240) throw new Error("زمان آزمون باید بین ۱ تا ۲۴۰ دقیقه باشد.");
  if (!input.pages.length || input.pages.length > 10 || input.pages.some((page) => !page.type.startsWith("image/") || page.size > 15 * 1024 * 1024)) throw new Error("یک تا ۱۰ تصویر آزمون (حداکثر ۱۵ مگابایت برای هرکدام) بارگذاری کنید.");
  if (!input.layout.length) throw new Error("ساختار پاسخ‌برگ را تعریف کنید.");
  const now = Date.now();
  const exam: ExamRecord = {
    id: nanoid(), advisorProfileId: input.advisor.id, studentProfileId: input.student.id, title,
    instructions: input.instructions.trim(), questionIds: [], durationMinutes: input.durationMinutes,
    deliveryMode: "image-sheet", answerSheetLayout: input.layout, sourceImagePages: input.pages,
    status: "assigned", createdAt: now, updatedAt: now
  };
  await inkoraDB.exams.add(exam);
  await addNotification(input.student.id, "exam", "آزمون تصویری زمان‌دار برای شما", `${title} · ${input.durationMinutes} دقیقه · برگه آزمون را دریافت کنید و پاسخ‌برگ را بارگذاری کنید.`, exam.id);
  return exam;
}

export async function closeExam(advisor: CommunityProfileRecord, examId: string) {
  requireAdvisor(advisor);
  const exam = await inkoraDB.exams.get(examId);
  if (!exam || exam.advisorProfileId !== advisor.id) throw new Error("آزمون پیدا نشد.");
  await inkoraDB.exams.update(examId, { status: "closed", updatedAt: Date.now() });
}

export async function startExam(student: CommunityProfileRecord, examId: string): Promise<ExamAttemptRecord> {
  requireStudent(student);
  const exam = await inkoraDB.exams.get(examId);
  if (!exam || exam.studentProfileId !== student.id) throw new Error("این آزمون در دسترس شما نیست.");
  const existing = await inkoraDB.examAttempts.where("[examId+studentProfileId]").equals([examId, student.id]).first();
  if (existing) {
    if (existing.status === "in-progress" && Date.now() >= existing.deadlineAt) return submitExamAttempt(student, examId, true);
    return existing;
  }
  if (exam.status !== "assigned") throw new Error("این آزمون بسته شده است.");
  const questions = await inkoraDB.examQuestions.bulkGet(exam.questionIds);
  const totalPointsPossible = exam.deliveryMode === "image-sheet"
    ? (exam.answerSheetLayout ?? []).reduce((total, question) => total + (question.points ?? 0), 0)
    : questions.reduce((total, question) => total + (question ? question.kind === "written" ? question.points : 1 : 0), 0);
  const now = Date.now();
  const attempt: ExamAttemptRecord = {
    id: nanoid(), examId, advisorProfileId: exam.advisorProfileId, studentProfileId: student.id,
    status: "in-progress", startedAt: now, deadlineAt: now + exam.durationMinutes * 60_000,
    answers: {}, objectivePointsEarned: 0, totalPointsPossible, createdAt: now, updatedAt: now
  };
  await inkoraDB.examAttempts.add(attempt);
  return attempt;
}

export async function saveExamAnswer(student: CommunityProfileRecord, examId: string, questionId: string, answer: string) {
  requireStudent(student);
  const exam = await inkoraDB.exams.get(examId);
  if (!exam?.questionIds.includes(questionId)) throw new Error("این سؤال متعلق به آزمون نیست.");
  const attempt = await inkoraDB.transaction("rw", inkoraDB.examAttempts, async () => {
    const current = await inkoraDB.examAttempts.where("[examId+studentProfileId]").equals([examId, student.id]).first();
    if (!current || current.status !== "in-progress") throw new Error("پاسخ‌برگ دیگر در حال ویرایش نیست.");
    if (Date.now() >= current.deadlineAt) return null;
    await inkoraDB.examAttempts.update(current.id, {
      answers: { ...current.answers, [questionId]: answer }, updatedAt: Date.now()
    });
    return current;
  });
  if (!attempt) {
    await submitExamAttempt(student, examId, true);
    throw new Error("زمان آزمون به پایان رسید و پاسخ‌های ثبت‌شده خودکار ارسال شدند.");
  }
}

export async function saveExamResponseFile(student: CommunityProfileRecord, examId: string, file: File) {
  requireStudent(student);
  const exam = await inkoraDB.exams.get(examId);
  if (!exam || exam.studentProfileId !== student.id || exam.deliveryMode !== "image-sheet") throw new Error("آزمون تصویری پیدا نشد.");
  if (!(file.type.startsWith("image/") || file.type === "application/pdf") || file.size > 25 * 1024 * 1024) throw new Error("پاسخ باید تصویر یا PDF و حداکثر ۲۵ مگابایت باشد.");
  const attempt = await inkoraDB.examAttempts.where("[examId+studentProfileId]").equals([examId, student.id]).first();
  if (!attempt || attempt.status !== "in-progress" || Date.now() >= attempt.deadlineAt) throw new Error("زمان ثبت پاسخ پایان یافته است.");
  await inkoraDB.examAttempts.update(attempt.id, { imageResponseBlob: file, imageResponseName: file.name, imageResponseMimeType: file.type, updatedAt: Date.now() });
}

export async function submitExamAttempt(student: CommunityProfileRecord, examId: string, autoSubmitted = false, imageResponse?: { blob: Blob; name: string }): Promise<ExamAttemptRecord> {
  requireStudent(student);
  const exam = await inkoraDB.exams.get(examId);
  const attempt = await inkoraDB.examAttempts.where("[examId+studentProfileId]").equals([examId, student.id]).first();
  if (!exam || !attempt) throw new Error("پاسخ‌برگ آزمون پیدا نشد.");
  if (attempt.status !== "in-progress") return attempt;
  const questions = (await inkoraDB.examQuestions.bulkGet(exam.questionIds)).filter((question): question is ExamQuestionRecord => Boolean(question));
  const objectiveQuestions = questions.filter((question) => question.kind !== "written");
  const correctCount = objectiveQuestions.filter((question) => attempt.answers[question.id] === question.correctChoiceId).length;
  const wrongCount = objectiveQuestions.filter((question) => Boolean(attempt.answers[question.id]) && attempt.answers[question.id] !== question.correctChoiceId).length;
  const blankCount = objectiveQuestions.length - correctCount - wrongCount;
  const objectivePointsEarned = objectiveQuestions.reduce((score, question) => {
    const answer = attempt.answers[question.id];
    if (!answer) return score;
    return score + (answer === question.correctChoiceId ? 1 : -1 / Math.max(1, question.choices.length - 1));
  }, 0);
  const submitted: ExamAttemptRecord = {
    ...attempt, status: "submitted", submittedAt: Date.now(), objectivePointsEarned,
    correctCount: objectiveQuestions.length ? correctCount : undefined,
    wrongCount: objectiveQuestions.length ? wrongCount : undefined,
    blankCount: objectiveQuestions.length ? blankCount : undefined,
    imageResponseBlob: imageResponse?.blob ?? attempt.imageResponseBlob,
    imageResponseName: imageResponse?.name ?? attempt.imageResponseName,
    imageResponseMimeType: imageResponse?.blob.type ?? attempt.imageResponseMimeType,
    autoSubmitted: autoSubmitted || Date.now() >= attempt.deadlineAt, updatedAt: Date.now()
  };
  await inkoraDB.examAttempts.put(submitted);
  await addNotification(exam.advisorProfileId, "exam-submission", "پاسخ‌برگ آزمون دریافت شد", `${student.name} · ${exam.title}${submitted.autoSubmitted ? " · ثبت خودکار پس از پایان زمان" : ""}`, exam.id);
  return submitted;
}

async function appendReportSnapshot(advisorProfileId: string, studentProfileId: string, snapshot: ExamResultSnapshot) {
  const todayIso = snapshot.reportDateIso ?? getPersianToday().isoDate;
  const report = await inkoraDB.endOfDayReports.where("[advisorProfileId+studentProfileId+reportDateIso]")
    .equals([advisorProfileId, studentProfileId, todayIso]).first();
  if (report && !report.examResults?.some((result) => result.examId === snapshot.examId)) {
    await inkoraDB.endOfDayReports.update(report.id, {
      examResults: [...(report.examResults ?? []), snapshot], updatedAt: Date.now()
    });
  }
}

export async function reviewExamAttempt(input: {
  advisor: CommunityProfileRecord;
  attemptId: string;
  writtenPoints: Record<string, number>;
  imagePercent?: number;
  imageCountsByOptionCount?: Record<string, { correct: number; wrong: number; blank: number }>;
  note: string;
}): Promise<ExamAttemptRecord> {
  requireAdvisor(input.advisor);
  const attempt = await inkoraDB.examAttempts.get(input.attemptId);
  if (!attempt || attempt.advisorProfileId !== input.advisor.id || attempt.status !== "submitted") throw new Error("پاسخ‌برگ برای تصحیح پیدا نشد.");
  const exam = await inkoraDB.exams.get(attempt.examId);
  if (!exam) throw new Error("آزمون پیدا نشد.");
  const questions = (await inkoraDB.examQuestions.bulkGet(exam.questionIds)).filter((question): question is ExamQuestionRecord => Boolean(question));
  const objectiveQuestions = questions.filter((question) => question.kind !== "written");
  const imageLayout = exam.answerSheetLayout ?? [];
  const imageObjectiveOnly = exam.deliveryMode === "image-sheet" && imageLayout.length > 0 && imageLayout.every((question) => {
    const kinds = getAnswerSheetQuestionKinds(question);
    return kinds.length === 1 && (kinds[0] === "multiple-choice" || kinds[0] === "true-false");
  });
  let imageScore: { percent: number; correct: number; wrong: number; blank: number; earned: number } | undefined;
  if (imageObjectiveOnly) {
    const optionCounts = Array.from(new Set(imageLayout.map((question) => question.kind === "true-false" ? 2 : question.optionCount ?? 4)));
    let correct = 0; let wrong = 0; let blank = 0; let earned = 0;
    for (const optionCount of optionCounts) {
      const group = input.imageCountsByOptionCount?.[String(optionCount)];
      const counts = group ? [group.correct, group.wrong, group.blank] : [-1, -1, -1];
      const expected = imageLayout.filter((question) => (question.kind === "true-false" ? 2 : question.optionCount ?? 4) === optionCount).length;
      if (!counts.every((value) => Number.isInteger(value) && value >= 0) || counts.reduce((sum, value) => sum + value, 0) !== expected) throw new Error(`تعداد درست، غلط و نزدهٔ سؤال‌های ${optionCount} گزینه‌ای باید برابر ${expected} باشد.`);
      correct += group!.correct; wrong += group!.wrong; blank += group!.blank;
      earned += group!.correct - group!.wrong / Math.max(1, optionCount - 1);
    }
    const percent = Math.max(0, Math.min(100, Math.round(earned * 100 / imageLayout.length)));
    imageScore = { percent, correct, wrong, blank, earned };
  } else if (exam.deliveryMode === "image-sheet" && (!Number.isFinite(input.imagePercent) || (input.imagePercent ?? -1) < 0 || (input.imagePercent ?? 101) > 100)) {
    throw new Error("درصد تصحیح‌شده باید بین صفر تا صد باشد.");
  }
  let writtenPointsEarned = 0;
  for (const question of questions.filter((item) => item.kind === "written")) {
    const points = Number(input.writtenPoints[question.id] ?? 0);
    if (!Number.isFinite(points) || points < 0 || points > question.points) throw new Error("نمره تشریحی از بارم سؤال بیشتر است.");
    writtenPointsEarned += points;
  }
  const totalPointsEarned = imageScore ? imageScore.earned : exam.deliveryMode === "image-sheet" ? (input.imagePercent ?? 0) : attempt.objectivePointsEarned + writtenPointsEarned;
  const percent = imageScore?.percent ?? (exam.deliveryMode === "image-sheet" ? (input.imagePercent ?? 0) : attempt.totalPointsPossible ? Math.max(0, Math.min(100, Math.round(totalPointsEarned * 100 / attempt.totalPointsPossible))) : 0);
  const now = Date.now();
  const reviewed: ExamAttemptRecord = {
    ...attempt, status: "graded", writtenPointsEarned, totalPointsEarned, percent,
    correctCount: imageScore?.correct ?? attempt.correctCount,
    wrongCount: imageScore?.wrong ?? attempt.wrongCount,
    blankCount: imageScore?.blank ?? attempt.blankCount,
    reviewNote: input.note.trim(), reviewedAt: now, updatedAt: now
  };
  await inkoraDB.examAttempts.put(reviewed);
  const snapshot: ExamResultSnapshot = {
    examId: exam.id, title: exam.title, questionCount: exam.deliveryMode === "image-sheet" ? (exam.answerSheetLayout?.length ?? 0) : exam.questionIds.length,
    percent,
    correctCount: reviewed.correctCount ?? (objectiveQuestions.length ? objectiveQuestions.filter((question) => attempt.answers[question.id] === question.correctChoiceId).length : undefined),
    wrongCount: reviewed.wrongCount, blankCount: reviewed.blankCount,
    recordedAt: now, reportDateIso: getTehranIsoDate(attempt.startedAt)
  };
  await appendReportSnapshot(input.advisor.id, attempt.studentProfileId, snapshot);
  await addNotification(attempt.studentProfileId, "exam-result", "نتیجه آزمون آماده شد", `${exam.title} · ${percent}٪${input.note.trim() ? ` · ${input.note.trim()}` : ""}`, exam.id);
  return reviewed;
}

export async function submitManualExamResult(input: {
  student: CommunityProfileRecord;
  examTitle: string;
  questionCount: number;
  correctCount: number;
  wrongCount: number;
  blankCount: number;
  percent: number;
  note: string;
}): Promise<ManualExamResultRecord> {
  requireStudent(input.student);
  const link = await inkoraDB.consultationLinks.where("studentProfileId").equals(input.student.id).first();
  if (!link?.advisorProfileId) throw new Error("برای ثبت نتیجه باید به مشاور متصل باشید.");
  const { questionCount, correctCount, wrongCount, blankCount, percent } = input;
  if (![questionCount, correctCount, wrongCount, blankCount].every((value) => Number.isInteger(value) && value >= 0) || questionCount < 1 || correctCount + wrongCount + blankCount !== questionCount) throw new Error("تعداد درست، غلط و نزده باید برابر تعداد کل سؤال‌ها باشد.");
  if (!Number.isFinite(percent) || percent < 0 || percent > 100) throw new Error("درصد باید بین صفر تا صد باشد.");
  const title = input.examTitle.trim();
  if (!title) throw new Error("نام آزمون را وارد کنید.");
  const now = Date.now();
  const record: ManualExamResultRecord = {
    id: nanoid(), advisorProfileId: link.advisorProfileId, studentProfileId: input.student.id,
    examTitle: title, questionCount, correctCount, wrongCount, blankCount, percent,
    note: input.note.trim(), status: "submitted", submittedAt: now, createdAt: now, updatedAt: now
  };
  await inkoraDB.manualExamResults.add(record);
  await addNotification(link.advisorProfileId, "manual-exam-result", "نتیجه آزمون برای بررسی ارسال شد", `${input.student.name} · ${title} · ${percent}٪`);
  return record;
}

export async function reviewManualExamResult(input: {
  advisor: CommunityProfileRecord;
  resultId: string;
  decision: "approved" | "rejected";
  note: string;
}): Promise<ManualExamResultRecord> {
  requireAdvisor(input.advisor);
  const record = await inkoraDB.manualExamResults.get(input.resultId);
  if (!record || record.advisorProfileId !== input.advisor.id || record.status !== "submitted") throw new Error("گزارش آزمون برای بررسی پیدا نشد.");
  const now = Date.now();
  const reviewed: ManualExamResultRecord = {
    ...record, status: input.decision, reviewNote: input.note.trim(), reviewedAt: now, updatedAt: now
  };
  await inkoraDB.manualExamResults.put(reviewed);
  if (input.decision === "approved") {
    await appendReportSnapshot(input.advisor.id, record.studentProfileId, {
      examId: `manual-${record.id}`, title: record.examTitle, questionCount: record.questionCount,
      percent: record.percent, correctCount: record.correctCount, recordedAt: now,
      wrongCount: record.wrongCount, blankCount: record.blankCount,
      reportDateIso: getTehranIsoDate(record.submittedAt)
    });
  }
  await addNotification(record.studentProfileId, "manual-exam-review", `نتیجه ${input.decision === "approved" ? "تأیید" : "رد"} شد`, `${record.examTitle}${input.note.trim() ? ` · ${input.note.trim()}` : ""}`);
  return reviewed;
}
