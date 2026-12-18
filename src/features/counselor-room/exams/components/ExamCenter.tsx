import { useEffect, useState, type FormEvent } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { ArrowDownToLine, ArrowLeft, BookOpenCheck, Check, Clock3, Folder, FolderPlus, ImagePlus, Plus, Search, Send, ShieldCheck, Trash2, X } from "lucide-react";
import { toast } from "sonner";

import type {
  CommunityProfileRecord, ExamAttemptRecord, ExamQuestionFolderRecord, ExamQuestionKind, ExamQuestionRecord,
  ExamRecord, ManualExamResultRecord
} from "../../../storage/models/storage.types";
import { inkoraDB } from "../../../storage/db/inkora.db";
import {
  closeExam, createExam, createExamQuestionFolder, deleteExamQuestion, deleteExamQuestionFolder, moveExamQuestionToFolder, reviewExamAttempt, reviewManualExamResult,
  saveExamAnswer, saveExamResponseFile, saveExamQuestion, startExam, submitExamAttempt, submitManualExamResult
} from "../services/examService";
import styles from "./ExamCenter.module.css";
import { buildAnswerSheetPdf, downloadBlob, getAnswerSheetQuestionKinds } from "../../../answer-sheets/answerSheetPdf";

type Tab = "bank" | "exams" | "manual";
interface Props { profile: CommunityProfileRecord; advisor?: CommunityProfileRecord; student?: CommunityProfileRecord; }

function BlobImage({ blob, alt }: { blob?: Blob; alt: string }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (!blob) { setUrl(""); return; }
    const objectUrl = URL.createObjectURL(blob);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [blob]);
  return url ? <img className={styles.questionImage} src={url} alt={alt} /> : null;
}

function BlobDocument({ blob, name }: { blob?: Blob; name?: string }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (!blob) { setUrl(""); return; }
    const objectUrl = URL.createObjectURL(blob); setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [blob]);
  if (!url || !blob) return null;
  return blob.type === "application/pdf" ? <iframe className={styles.responsePreview} src={url} title={name || "پاسخ‌برگ ارسال‌شده"} /> : <img className={styles.responsePreview} src={url} alt={name || "پاسخ‌برگ ارسال‌شده"} />;
}

function formatDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  return `${String(minutes).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

export function ExamCenter({ profile, advisor, student }: Props) {
  const isAdvisor = profile.role === "advisor";
  const [tab, setTab] = useState<Tab>(isAdvisor ? "bank" : "exams");
  const [prompt, setPrompt] = useState("");
  const [kind, setKind] = useState<ExamQuestionKind>("multiple-choice");
  const [subject, setSubject] = useState("");
  const [topic, setTopic] = useState("");
  const [tagsText, setTagsText] = useState("");
  const [points, setPoints] = useState(1);
  const [choices, setChoices] = useState(["", "", "", ""]);
  const [correctChoice, setCorrectChoice] = useState(0);
  const [questionImage, setQuestionImage] = useState<Blob>();
  const [questionSaving, setQuestionSaving] = useState(false);
  const [examTitle, setExamTitle] = useState("");
  const [examInstructions, setExamInstructions] = useState("");
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<string[]>([]);
  const [activeExamId, setActiveExamId] = useState<string | null>(null);
  const [answerDraft, setAnswerDraft] = useState<Record<string, string>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [manualTitle, setManualTitle] = useState("");
  const [manualQuestionCount, setManualQuestionCount] = useState(20);
  const [manualCorrect, setManualCorrect] = useState(0);
  const [manualWrong, setManualWrong] = useState(0);
  const [manualBlank, setManualBlank] = useState(20);
  const [manualPercent, setManualPercent] = useState(0);
  const [manualNote, setManualNote] = useState("");
  const [reviewNote, setReviewNote] = useState("");
  const [reviewScores, setReviewScores] = useState<Record<string, string>>({});
  const [reviewingAttemptId, setReviewingAttemptId] = useState<string | null>(null);
  const [savingAnswerId, setSavingAnswerId] = useState("");
  const [downloadingSheet, setDownloadingSheet] = useState(false);
  const [responseFile, setResponseFile] = useState<File | null>(null);
  const [reviewImagePercent, setReviewImagePercent] = useState("0");
  const [reviewImageCounts, setReviewImageCounts] = useState<Record<string, { correct: string; wrong: string; blank: string }>>({});
  const [bankSearch, setBankSearch] = useState("");
  const [bankFolderId, setBankFolderId] = useState("all");
  const [bankTag, setBankTag] = useState("");
  const [newFolderName, setNewFolderName] = useState("");
  const [showQuestionForm, setShowQuestionForm] = useState(false);
  const [selectionSearch, setSelectionSearch] = useState("");
  const [selectionFolderId, setSelectionFolderId] = useState("all");

  const advisorId = isAdvisor ? profile.id : advisor?.id;
  const studentId = isAdvisor ? student?.id : profile.id;
  const questions = useLiveQuery(() => advisorId
    ? inkoraDB.examQuestions.where("advisorProfileId").equals(advisorId).reverse().sortBy("updatedAt")
    : Promise.resolve([] as ExamQuestionRecord[]), [advisorId]) ?? [];
  const folders = useLiveQuery(() => advisorId
    ? inkoraDB.examQuestionFolders.where("advisorProfileId").equals(advisorId).sortBy("name")
    : Promise.resolve([] as ExamQuestionFolderRecord[]), [advisorId]) ?? [];
  const exams = useLiveQuery(() => {
    if (isAdvisor && advisorId) return inkoraDB.exams.where("advisorProfileId").equals(advisorId).reverse().sortBy("createdAt");
    if (studentId) return inkoraDB.exams.where("studentProfileId").equals(studentId).reverse().sortBy("createdAt");
    return Promise.resolve([] as ExamRecord[]);
  }, [isAdvisor, advisorId, studentId]) ?? [];
  const attempts = useLiveQuery(() => {
    if (isAdvisor && advisorId) return inkoraDB.examAttempts.where("advisorProfileId").equals(advisorId).reverse().sortBy("createdAt");
    if (studentId) return inkoraDB.examAttempts.where("studentProfileId").equals(studentId).reverse().sortBy("createdAt");
    return Promise.resolve([] as ExamAttemptRecord[]);
  }, [isAdvisor, advisorId, studentId]) ?? [];
  const manualResults = useLiveQuery(() => {
    if (isAdvisor && advisorId) return inkoraDB.manualExamResults.where("advisorProfileId").equals(advisorId).reverse().sortBy("createdAt");
    if (studentId) return inkoraDB.manualExamResults.where("studentProfileId").equals(studentId).reverse().sortBy("createdAt");
    return Promise.resolve([] as ManualExamResultRecord[]);
  }, [isAdvisor, advisorId, studentId]) ?? [];
  const visibleExams = exams.filter((exam) => !isAdvisor || !studentId || exam.studentProfileId === studentId);
  const visibleAttempts = attempts.filter((attempt) => !isAdvisor || !studentId || attempt.studentProfileId === studentId);
  const visibleManualResults = manualResults.filter((item) => !isAdvisor || !studentId || item.studentProfileId === studentId);
  const bankTags = Array.from(new Set(questions.flatMap((question) => question.tags))).sort((a, b) => a.localeCompare(b, "fa"));
  const filteredBankQuestions = questions.filter((question) => {
    const query = bankSearch.trim().toLocaleLowerCase();
    const matchesText = !query || [question.prompt, question.subject, question.topic, ...question.tags].join(" ").toLocaleLowerCase().includes(query);
    const matchesFolder = bankFolderId === "all" || (bankFolderId === "unfiled" ? !question.folderId : question.folderId === bankFolderId);
    const matchesTag = !bankTag || question.tags.includes(bankTag);
    return matchesText && matchesFolder && matchesTag;
  });
  const selectionQuestions = questions.filter((question) => {
    const query = selectionSearch.trim().toLocaleLowerCase();
    return (selectionFolderId === "all" || (selectionFolderId === "unfiled" ? !question.folderId : question.folderId === selectionFolderId))
      && (!query || [question.prompt, question.subject, question.topic, ...question.tags].join(" ").toLocaleLowerCase().includes(query));
  });
  const activeExam = exams.find((exam) => exam.id === activeExamId);
  const activeAttempt = activeExam ? attempts.find((attempt) => attempt.examId === activeExam.id) : undefined;
  const activeQuestions = useLiveQuery(async () => activeExam
    ? (await inkoraDB.examQuestions.bulkGet(activeExam.questionIds)).filter((item): item is ExamQuestionRecord => Boolean(item))
    : [], [activeExam?.id, activeExam?.questionIds.join("|")]) ?? [];
  const reviewAttempt = attempts.find((attempt) => attempt.id === reviewingAttemptId);
  const reviewExam = exams.find((exam) => exam.id === reviewAttempt?.examId);
  const reviewQuestions = useLiveQuery(async () => reviewExam
    ? (await inkoraDB.examQuestions.bulkGet(reviewExam.questionIds)).filter((item): item is ExamQuestionRecord => Boolean(item))
    : [], [reviewExam?.id, reviewExam?.questionIds.join("|")]) ?? [];
  const reviewImageOptionCounts = Array.from(new Set((reviewExam?.answerSheetLayout ?? [])
    .filter((question) => getAnswerSheetQuestionKinds(question).length === 1 && getAnswerSheetQuestionKinds(question).some((kind) => kind === "multiple-choice" || kind === "true-false"))
    .map((question) => question.kind === "true-false" ? 2 : question.optionCount ?? 4)));
  const reviewImageIsObjective = Boolean(reviewExam?.deliveryMode === "image-sheet" && reviewExam.answerSheetLayout?.length && reviewExam.answerSheetLayout.every((question) => {
    const kinds = getAnswerSheetQuestionKinds(question);
    return kinds.length === 1 && (kinds[0] === "multiple-choice" || kinds[0] === "true-false");
  }));

  useEffect(() => {
    if (!activeAttempt || activeAttempt.status !== "in-progress") return;
    setAnswerDraft(activeAttempt.answers);
    let autoSubmitting = false;
    const updateTime = () => {
      const remaining = Math.max(0, Math.ceil((activeAttempt.deadlineAt - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (remaining === 0 && !autoSubmitting) {
        autoSubmitting = true;
        void submitExamAttempt(profile, activeAttempt.examId, true)
          .then(() => toast.info("زمان آزمون تمام شد؛ پاسخ‌های ثبت‌شده ارسال شدند."))
          .catch((error: unknown) => toast.error(error instanceof Error ? error.message : "ثبت خودکار آزمون ناموفق بود."));
      }
    };
    updateTime();
    const timer = window.setInterval(updateTime, 500);
    return () => window.clearInterval(timer);
  }, [activeAttempt?.id, activeAttempt?.status, activeAttempt?.deadlineAt, profile]);

  const saveQuestion = async (event: FormEvent) => {
    event.preventDefault();
    if (!isAdvisor) return;
    setQuestionSaving(true);
    try {
      await saveExamQuestion({
        advisor: profile, kind, prompt, imageBlob: questionImage,
        choices: choices.map((text, index) => ({ id: `choice-${index + 1}`, text })),
        correctChoiceId: kind === "true-false" ? (correctChoice === 0 ? "true" : "false") : `choice-${correctChoice + 1}`,
        points: kind === "written" ? points : 1, subject, topic, tags: tagsText.split(/[,،]/), folderId: bankFolderId !== "all" && bankFolderId !== "unfiled" ? bankFolderId : undefined
      });
      setPrompt(""); setQuestionImage(undefined); setSubject(""); setTopic(""); setTagsText("");
      setChoices(["", "", "", ""]); setCorrectChoice(0); setPoints(1);
      setShowQuestionForm(false);
      toast.success("سؤال به بانک جامع اضافه شد.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "ذخیره سؤال ناموفق بود.");
    } finally { setQuestionSaving(false); }
  };

  const handleCreateFolder = async (event: FormEvent) => {
    event.preventDefault();
    try {
      const folder = await createExamQuestionFolder(profile, newFolderName);
      setNewFolderName(""); setBankFolderId(folder.id);
      toast.success("پوشه ساخته شد.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "ساخت پوشه ناموفق بود."); }
  };

  const handleMoveQuestion = async (questionId: string, folderId: string) => {
    try { await moveExamQuestionToFolder(profile, questionId, folderId || undefined); toast.success("جای سؤال در بانک به‌روزرسانی شد."); }
    catch (error) { toast.error(error instanceof Error ? error.message : "انتقال سؤال ناموفق بود."); }
  };

  const handleCreateExam = async (event: FormEvent) => {
    event.preventDefault();
    if (!student) { toast.error("ابتدا یک محصل را از فهرست پیوندها انتخاب کنید."); return; }
    try {
      await createExam({ advisor: profile, student, title: examTitle, instructions: examInstructions, questionIds: selectedQuestionIds, durationMinutes });
      setExamTitle(""); setExamInstructions(""); setSelectedQuestionIds([]); setTab("exams");
      toast.success(`آزمون برای ${student.name} فرستاده شد.`);
    } catch (error) { toast.error(error instanceof Error ? error.message : "ساخت آزمون ناموفق بود."); }
  };

  const beginExam = async (exam: ExamRecord) => {
    try {
      const attempt = await startExam(profile, exam.id);
      setActiveExamId(exam.id);
      setAnswerDraft(attempt.answers);
      setResponseFile(attempt.imageResponseBlob ? new File([attempt.imageResponseBlob], attempt.imageResponseName || "response", { type: attempt.imageResponseMimeType || attempt.imageResponseBlob.type }) : null);
    } catch (error) { toast.error(error instanceof Error ? error.message : "شروع آزمون ناموفق بود."); }
  };

  const saveAnswer = async (questionId: string, value: string) => {
    setAnswerDraft((current) => ({ ...current, [questionId]: value }));
    if (!activeExam) return;
    setSavingAnswerId(questionId);
    try { await saveExamAnswer(profile, activeExam.id, questionId, value); }
    catch (error) { toast.error(error instanceof Error ? error.message : "ذخیره پاسخ ناموفق بود."); }
    finally { setSavingAnswerId((current) => current === questionId ? "" : current); }
  };

  const finishExam = async (auto = false) => {
    if (!activeExam) return;
    try {
      await submitExamAttempt(profile, activeExam.id, auto, responseFile ? { blob: responseFile, name: responseFile.name } : undefined);
      setActiveExamId(null);
      toast.success(auto ? "پاسخ‌های ثبت‌شده ارسال شدند." : "پاسخ‌برگ با موفقیت تحویل شد.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "تحویل آزمون ناموفق بود."); }
  };

  const chooseResponseFile = async (file?: File) => {
    if (!activeExam || !file) return;
    try { await saveExamResponseFile(profile, activeExam.id, file); setResponseFile(file); toast.success("پاسخ‌برگ برای تحویل ذخیره شد."); }
    catch (error) { toast.error(error instanceof Error ? error.message : "ذخیره فایل پاسخ ناموفق بود."); }
  };

  const handleManualCount = (field: "total" | "correct" | "wrong" | "blank", value: number) => {
    const bounded = Math.max(0, Math.floor(value || 0));
    if (field === "total") {
      setManualQuestionCount(bounded);
      setManualBlank(Math.max(0, bounded - manualCorrect - manualWrong));
    } else if (field === "correct") {
      setManualCorrect(bounded); setManualBlank(Math.max(0, manualQuestionCount - bounded - manualWrong));
    } else if (field === "wrong") {
      setManualWrong(bounded); setManualBlank(Math.max(0, manualQuestionCount - manualCorrect - bounded));
    } else setManualBlank(bounded);
  };

  const sendManualResult = async (event: FormEvent) => {
    event.preventDefault();
    try {
      await submitManualExamResult({ student: profile, examTitle: manualTitle, questionCount: manualQuestionCount, correctCount: manualCorrect, wrongCount: manualWrong, blankCount: manualBlank, percent: manualPercent, note: manualNote });
      setManualTitle(""); setManualNote("");
      toast.success("نتیجه برای بررسی مشاور ارسال شد.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "ارسال نتیجه ناموفق بود."); }
  };

  const gradeAttempt = async (event: FormEvent) => {
    event.preventDefault();
    if (!reviewAttempt) return;
    try {
      await reviewExamAttempt({ advisor: profile, attemptId: reviewAttempt.id, writtenPoints: Object.fromEntries(Object.entries(reviewScores).map(([id, value]) => [id, Number(value || 0)])), imagePercent: Number(reviewImagePercent), imageCountsByOptionCount: Object.fromEntries(Object.entries(reviewImageCounts).map(([count, values]) => [count, { correct: Number(values.correct), wrong: Number(values.wrong), blank: Number(values.blank) }])), note: reviewNote });
      setReviewingAttemptId(null); setReviewScores({}); setReviewNote("");
      toast.success("آزمون تصحیح شد؛ نتیجه به محصل اعلام و به گزارش روز پیوند خورد.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "تصحیح آزمون ناموفق بود."); }
  };

  const downloadExamAnswerSheet = async (sheetTitle: string, sheetQuestions: ExamQuestionRecord[]) => {
    if (!sheetQuestions.length) { toast.error("برای پاسخ‌برگ حداقل یک سؤال انتخاب کنید."); return; }
    setDownloadingSheet(true);
    try {
      const pdf = await buildAnswerSheetPdf({
        title: sheetTitle,
        institute: "",
        subject: sheetQuestions.find((question) => question.subject)?.subject ?? "",
        date: "",
        pageSize: "A4",
        includeIdentityFields: true,
        layoutMode: sheetQuestions.every((question) => question.kind !== "written") ? "test-bubbles" : "written",
        questions: sheetQuestions.map((question) => ({
          kind: question.kind,
          optionCount: question.choices.length,
          points: question.kind === "written" ? question.points : undefined,
          prompt: question.prompt
        }))
      });
      downloadBlob(pdf, `${sheetTitle.trim().replace(/[^\p{L}\p{N}-]+/gu, "-") || "answer-sheet"}.pdf`);
      toast.success("پاسخ‌برگ این آزمون دانلود شد.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "ساخت پاسخ‌برگ ناموفق بود.");
    } finally { setDownloadingSheet(false); }
  };

  const downloadImageExamSheet = async (exam: ExamRecord) => {
    if (!exam.answerSheetLayout?.length) return;
    setDownloadingSheet(true);
    try {
      const pages = (exam.sourceImagePages ?? []).map((blob, index) => new File([blob], `صفحه-${index + 1}.png`, { type: blob.type || "image/png" }));
      const pdf = await buildAnswerSheetPdf({ title: exam.title, institute: "", subject: "", date: "", pageSize: "A4", includeIdentityFields: true, layoutMode: exam.answerSheetLayout.every((question) => getAnswerSheetQuestionKinds(question).every((kind) => kind === "multiple-choice" || kind === "true-false")) ? "test-bubbles" : "written", questions: exam.answerSheetLayout, sourceImages: pages });
      downloadBlob(pdf, `${exam.title.replace(/[^\p{L}\p{N}-]+/gu, "-") || "exam"}-answer-sheet.pdf`);
    } catch (error) { toast.error(error instanceof Error ? error.message : "ساخت پاسخ‌برگ ناموفق بود."); }
    finally { setDownloadingSheet(false); }
  };

  const tabs: Array<[Tab, string, number]> = isAdvisor
    ? [["bank", "بانک سؤال", questions.length], ["exams", "آزمون‌ها", visibleExams.length], ["manual", "نتایج ارسالی", visibleManualResults.filter((item) => item.status === "submitted").length + visibleAttempts.filter((item) => item.status === "submitted").length]]
    : [["exams", "آزمون‌های من", exams.filter((exam) => exam.status === "assigned").length], ["manual", "ثبت نتیجه آزمون", 0]];

  return (
    <section className={styles.center} dir="rtl">
      <header className={styles.header}>
        <div className={styles.headerIcon}><BookOpenCheck size={20} /></div>
        <div><h2>پنل آزمون</h2><p>{isAdvisor ? student ? `ساخت آزمون برای ${student.name} · بانک سؤال و تصحیح` : "برای ساخت آزمون، ابتدا محصل را از کارت پیوندها انتخاب کنید." : `آزمون‌ها و گزارش عملکرد · ${advisor?.name ?? "مشاور"}`}</p></div>
        <span className={styles.headerBadge}>بانک جامع · پاسخ‌برگ · زمان‌سنج</span>
      </header>
      <nav className={styles.tabs}>
        {tabs.map(([id, label, count]) => <button key={id} type="button" className={tab === id ? styles.tabActive : styles.tab} onClick={() => { setTab(id); setActiveExamId(null); }}>{label}{count > 0 && <span>{count}</span>}</button>)}
      </nav>

      {tab === "bank" && isAdvisor && (
        <div className={styles.bankPage} dir="rtl">
          <header className={styles.bankHeader}><button type="button" className={styles.bankBack} onClick={() => setTab("exams")}><ArrowLeft size={17} />بازگشت به آزمون‌ها</button><div><span>آرشیو قابل استفادهٔ مجدد</span><h2>بانک سؤال</h2><p>پوشه‌بندی، برچسب‌گذاری و جست‌وجوی سؤال‌ها در یک فضای مستقل</p></div><button type="button" className={styles.primaryButton} onClick={() => setShowQuestionForm(true)}><Plus size={16} />افزودن سؤال</button></header>
          <div className={styles.bankToolbar}><label className={styles.bankSearch}><Search size={17} /><input value={bankSearch} onChange={(event) => setBankSearch(event.target.value)} placeholder="جست‌وجو در متن، درس، مبحث یا برچسب…" /></label><span>{filteredBankQuestions.length.toLocaleString("fa-IR")} سؤال</span></div>
          <div className={styles.bankLayout}>
            <aside className={styles.folderSidebar}>
              <strong>پوشه‌ها</strong>
              <button type="button" className={bankFolderId === "all" ? styles.folderActive : styles.folderButton} onClick={() => setBankFolderId("all")}><Folder size={16} />همهٔ سؤال‌ها <i>{questions.length}</i></button>
              <button type="button" className={bankFolderId === "unfiled" ? styles.folderActive : styles.folderButton} onClick={() => setBankFolderId("unfiled")}><Folder size={16} />بدون پوشه <i>{questions.filter((item) => !item.folderId).length}</i></button>
              {folders.map((folder) => <div className={styles.folderEntry} key={folder.id}><button type="button" className={bankFolderId === folder.id ? styles.folderActive : styles.folderButton} onClick={() => setBankFolderId(folder.id)}><Folder size={16} />{folder.name}<i>{questions.filter((item) => item.folderId === folder.id).length}</i></button><button type="button" aria-label={`حذف پوشه ${folder.name}`} title="حذف پوشه؛ سؤال‌ها حفظ می‌شوند" onClick={() => void deleteExamQuestionFolder(profile, folder.id).then(() => { if (bankFolderId === folder.id) setBankFolderId("all"); toast.success("پوشه حذف شد؛ سؤال‌ها به بدون پوشه منتقل شدند."); }).catch((error: unknown) => toast.error(error instanceof Error ? error.message : "حذف پوشه ناموفق بود."))}><Trash2 size={14} /></button></div>)}
              <form className={styles.folderCreate} onSubmit={(event) => void handleCreateFolder(event)}><input value={newFolderName} onChange={(event) => setNewFolderName(event.target.value)} placeholder="نام پوشهٔ تازه" maxLength={48} /><button type="submit" aria-label="ساخت پوشه"><FolderPlus size={17} /></button></form>
              {bankTags.length > 0 && <><strong className={styles.tagHeading}>برچسب‌ها</strong><div className={styles.bankTagList}><button type="button" className={!bankTag ? styles.tagSelected : styles.tagButton} onClick={() => setBankTag("")}>همه</button>{bankTags.map((tag) => <button key={tag} type="button" className={bankTag === tag ? styles.tagSelected : styles.tagButton} onClick={() => setBankTag(bankTag === tag ? "" : tag)}>#{tag}</button>)}</div></>}
            </aside>
            <section className={styles.bankResults}>
              {!filteredBankQuestions.length ? <div className={styles.bankEmpty}><BookOpenCheck size={30} /><strong>سؤالی پیدا نشد</strong><span>جست‌وجو یا برچسب دیگری را امتحان کنید، یا سؤال تازه بسازید.</span><button type="button" className={styles.primaryButton} onClick={() => setShowQuestionForm(true)}><Plus size={15} />ساخت سؤال</button></div> : <div className={styles.bankQuestionGrid}>{filteredBankQuestions.map((question) => <article key={question.id} className={styles.bankQuestionCard}><div className={styles.bankCardTop}><span className={styles.kindBadge}>{question.kind === "written" ? "تشریحی" : question.kind === "true-false" ? "درست / نادرست" : "چهارگزینه‌ای"}</span>{question.kind === "written" && <strong>{question.points} نمره</strong>}<button type="button" onClick={() => void deleteExamQuestion(profile, question.id).then(() => toast.success("سؤال حذف شد.")).catch((error: unknown) => toast.error(error instanceof Error ? error.message : "حذف انجام نشد."))} aria-label="حذف سؤال"><Trash2 size={15} /></button></div><p>{question.prompt || "سؤال تصویری"}</p><BlobImage blob={question.imageBlob} alt="تصویر سؤال" /><small>{[question.subject, question.topic].filter(Boolean).join(" · ") || "بدون درس و مبحث"}</small><div className={styles.bankCardTags}>{question.tags.map((tag) => <button type="button" key={tag} onClick={() => setBankTag(tag)}>#{tag}</button>)}</div><label className={styles.moveFolder}>قرار دادن در پوشه<select value={question.folderId ?? ""} onChange={(event) => void handleMoveQuestion(question.id, event.target.value)}><option value="">بدون پوشه</option>{folders.map((folder) => <option value={folder.id} key={folder.id}>{folder.name}</option>)}</select></label></article>)}</div>}
            </section>
          </div>
          {showQuestionForm && <div className={styles.modalBackdrop} onMouseDown={(event) => { if (event.target === event.currentTarget) setShowQuestionForm(false); }}><form className={`${styles.reviewDialog} ${styles.questionFormDialog}`} onSubmit={(event) => void saveQuestion(event)}><header><div><span>بانک سؤال</span><h3>افزودن سؤال تازه</h3></div><button type="button" onClick={() => setShowQuestionForm(false)} aria-label="بستن"><X size={18} /></button></header><label className={styles.field}>نوع سؤال<select value={kind} onChange={(event) => setKind(event.target.value as ExamQuestionKind)}><option value="multiple-choice">چهارگزینه‌ای</option><option value="true-false">درست / نادرست</option><option value="written">تشریحی</option></select></label><label className={styles.field}>صورت سؤال<textarea rows={4} value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder="متن سؤال را بنویسید…" /></label><label className={styles.imageUpload}><ImagePlus size={17} />{questionImage ? "تصویر سؤال انتخاب شد" : "افزودن تصویر به سؤال"}<input type="file" accept="image/*" onChange={(event) => setQuestionImage(event.target.files?.[0])} /></label><BlobImage blob={questionImage} alt="پیش‌نمایش تصویر سؤال" />{kind === "multiple-choice" && <div className={styles.choiceEditor}>{choices.map((choice, index) => <label key={index}><input type="radio" name="correct-choice" checked={correctChoice === index} onChange={() => setCorrectChoice(index)} aria-label={`گزینه ${index + 1} پاسخ درست است`} /><input value={choice} onChange={(event) => setChoices((current) => current.map((item, itemIndex) => itemIndex === index ? event.target.value : item))} placeholder={`گزینه ${index + 1}`} /></label>)}</div>}{kind === "true-false" && <label className={styles.field}>پاسخ صحیح<select value={correctChoice} onChange={(event) => setCorrectChoice(Number(event.target.value))}><option value={0}>درست</option><option value={1}>نادرست</option></select></label>}<div className={styles.fieldRow}><label className={styles.field}>درس<input value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="مثلاً زیست‌شناسی" /></label><label className={styles.field}>مبحث<input value={topic} onChange={(event) => setTopic(event.target.value)} placeholder="مثلاً ژنتیک" /></label></div><label className={styles.field}>برچسب‌ها<input value={tagsText} onChange={(event) => setTagsText(event.target.value)} placeholder="فصل ۲، کنکور، دشوار" /></label><div className={styles.fieldRow}><label className={styles.field}>پوشه<select value={bankFolderId !== "all" && bankFolderId !== "unfiled" ? bankFolderId : ""} onChange={(event) => setBankFolderId(event.target.value || "unfiled")}><option value="">بدون پوشه</option>{folders.map((folder) => <option key={folder.id} value={folder.id}>{folder.name}</option>)}</select></label>{kind === "written" && <label className={styles.field}>بارم سؤال تشریحی<input type="number" min={1} max={100} value={points} onChange={(event) => setPoints(Number(event.target.value))} /></label>}</div><button type="submit" className={styles.primaryButton} disabled={questionSaving}><Plus size={15} />{questionSaving ? "در حال ذخیره…" : "ذخیره سؤال در بانک"}</button></form></div>}
        </div>
      )}

      {tab === "exams" && isAdvisor && (
        <div className={styles.columns}>
          <form className={styles.card} onSubmit={(event) => void handleCreateExam(event)}>
            <div className={styles.cardHeading}><div><span>آزمون جدید</span><h3>انتخاب سؤال و زمان</h3></div><Clock3 size={18} /></div>
            {!student && <p className={styles.warning}>ابتدا یک محصل را از فهرست پیوندها انتخاب کنید.</p>}
            <label className={styles.field}>نام آزمون<input value={examTitle} onChange={(event) => setExamTitle(event.target.value)} placeholder="آزمون فصل سوم" /></label>
            <label className={styles.field}>دستورالعمل<textarea rows={2} value={examInstructions} onChange={(event) => setExamInstructions(event.target.value)} placeholder="زمان آزمون از لحظه شروع محاسبه می‌شود." /></label>
            <label className={styles.field}>زمان به دقیقه<input type="number" min={1} max={240} value={durationMinutes} onChange={(event) => setDurationMinutes(Number(event.target.value))} /></label>
            <div className={styles.pickerHeading}><span>انتخاب از بانک سؤال</span><small>{selectedQuestionIds.length} انتخاب شده</small></div><p className={styles.scoringNote}>سؤال‌های تستی بارم جداگانه ندارند؛ درست +۱، غلط −۱/(تعداد گزینه‌ها−۱)، نزده ۰.</p>
            <div className={styles.selectionTools}><label className={styles.bankSearch}><Search size={15} /><input value={selectionSearch} onChange={(event) => setSelectionSearch(event.target.value)} placeholder="جست‌وجو در بانک…" /></label><select value={selectionFolderId} onChange={(event) => setSelectionFolderId(event.target.value)}><option value="all">همهٔ پوشه‌ها</option><option value="unfiled">بدون پوشه</option>{folders.map((folder) => <option value={folder.id} key={folder.id}>{folder.name}</option>)}</select><button type="button" className={styles.textButton} onClick={() => setTab("bank")}>مدیریت بانک</button></div>
            <div className={styles.questionPicker}>{selectionQuestions.map((question) => <label className={styles.questionPickCard} key={question.id}><input type="checkbox" checked={selectedQuestionIds.includes(question.id)} onChange={(event) => setSelectedQuestionIds((current) => event.target.checked ? [...current, question.id] : current.filter((id) => id !== question.id))} /><span><strong>{question.prompt || "سؤال تصویری"}</strong><small>{[question.subject, question.topic].filter(Boolean).join(" · ") || "بدون درس و مبحث"}{question.tags.length ? ` · ${question.tags.map((tag) => `#${tag}`).join(" ")}` : ""}</small><small>{folders.find((folder) => folder.id === question.folderId)?.name ?? "بدون پوشه"}</small></span><i>{question.kind === "written" ? `${question.points} نمره` : question.kind === "true-false" ? "درست/نادرست · بدون بارم" : "تستی · بدون بارم"}</i></label>)}{!selectionQuestions.length && <p className={styles.empty}>سؤالی با این جست‌وجو و پوشه پیدا نشد. <button type="button" className={styles.textButton} onClick={() => setTab("bank")}>رفتن به بانک سؤال</button></p>}</div>
            <button type="submit" className={styles.primaryButton} disabled={!student}><Send size={15} />ارسال آزمون برای محصل</button>
            <button type="button" className={styles.sheetDownloadButton} onClick={() => void downloadExamAnswerSheet(examTitle || "پاسخ‌برگ آزمون", selectedQuestionIds.map((id) => questions.find((question) => question.id === id)).filter((question): question is ExamQuestionRecord => Boolean(question)))} disabled={downloadingSheet}><ArrowDownToLine size={14} />{downloadingSheet ? "در حال ساخت پاسخ‌برگ…" : "دانلود پاسخ‌برگ همین آزمون"}</button>
          </form>
          <section className={styles.card}>
            <div className={styles.cardHeading}><div><span>پیگیری و تصحیح</span><h3>آزمون‌های تعریف‌شده</h3></div><strong>{exams.length}</strong></div>
            <div className={styles.questionList}>{visibleExams.map((exam) => <article key={exam.id} className={styles.questionCard}><div className={styles.questionTop}><strong>{exam.title}</strong><span className={exam.status === "assigned" ? styles.kindBadge : styles.statusBadge}>{exam.status === "assigned" ? "فعال" : "بسته"}</span></div><p>{isAdvisor ? `برای ${student?.name ?? "محصل"}` : `${exam.durationMinutes} دقیقه · ${exam.deliveryMode === "image-sheet" ? `${exam.sourceImagePages?.length ?? 0} صفحهٔ تصویری` : `${exam.questionIds.length} سؤال`}`}</p><div className={styles.attemptRow}><span>{visibleAttempts.find((item) => item.examId === exam.id)?.status === "graded" ? `نمره: ${visibleAttempts.find((item) => item.examId === exam.id)?.percent}٪` : visibleAttempts.find((item) => item.examId === exam.id)?.status === "submitted" ? "پاسخ‌برگ در انتظار تصحیح" : visibleAttempts.find((item) => item.examId === exam.id)?.status === "in-progress" ? "در حال پاسخ‌گویی" : "هنوز شروع نشده"}</span>{isAdvisor && exam.status === "assigned" && <button type="button" className={styles.textButton} onClick={() => void closeExam(profile, exam.id).then(() => toast.success("آزمون بسته شد."))}>بستن آزمون</button>}</div>{!isAdvisor && exam.status === "assigned" && !visibleAttempts.some((item) => item.examId === exam.id && item.status !== "in-progress") && <button type="button" className={styles.primaryButton} onClick={() => void beginExam(exam)}>{visibleAttempts.some((item) => item.examId === exam.id) ? "ادامه آزمون" : "شروع آزمون"}</button>}</article>)}</div>
            {isAdvisor && visibleAttempts.filter((attempt) => attempt.status === "submitted").map((attempt) => <article key={attempt.id} className={styles.submissionCard}><div><strong>{student?.name ?? "محصل"}</strong><small>{visibleExams.find((item) => item.id === attempt.examId)?.title} · {attempt.autoSubmitted ? "اتمام خودکار زمان" : "تحویل‌شده"}</small></div><button type="button" className={styles.primaryButton} onClick={() => { const exam = visibleExams.find((item) => item.id === attempt.examId); const counts = Array.from(new Set((exam?.answerSheetLayout ?? []).filter((question) => question.kind === "multiple-choice" || question.kind === "true-false").map((question) => question.kind === "true-false" ? 2 : question.optionCount ?? 4))); setReviewingAttemptId(attempt.id); setReviewScores({}); setReviewImagePercent("0"); setReviewImageCounts(Object.fromEntries(counts.map((count) => [String(count), { correct: "0", wrong: "0", blank: "0" }]))); }}>تصحیح پاسخ‌برگ</button></article>)}
          </section>
        </div>
      )}

      {tab === "manual" && !isAdvisor && (
        <div className={styles.columns}>
          <form className={styles.card} onSubmit={(event) => void sendManualResult(event)}>
            <div className={styles.cardHeading}><div><span>بدون آزمون آنلاین</span><h3>ثبت نتیجه آزمونی که بیرون از سامانه دادی</h3></div><ShieldCheck size={19} /></div>
            <label className={styles.field}>نام آزمون<input value={manualTitle} onChange={(event) => setManualTitle(event.target.value)} placeholder="نام آزمون یا مؤسسه" required /></label>
            <div className={styles.fieldRow}><label className={styles.field}>تعداد کل سؤال<input type="number" min={1} value={manualQuestionCount} onChange={(event) => handleManualCount("total", Number(event.target.value))} /></label><label className={styles.field}>درصد<input type="number" min={0} max={100} value={manualPercent} onChange={(event) => setManualPercent(Number(event.target.value))} /></label></div>
            <div className={styles.fieldRow}><label className={styles.field}>درست<input type="number" min={0} value={manualCorrect} onChange={(event) => handleManualCount("correct", Number(event.target.value))} /></label><label className={styles.field}>غلط<input type="number" min={0} value={manualWrong} onChange={(event) => handleManualCount("wrong", Number(event.target.value))} /></label><label className={styles.field}>نزده<input type="number" min={0} value={manualBlank} onChange={(event) => handleManualCount("blank", Number(event.target.value))} /></label></div>
            <label className={styles.field}>توضیح برای مشاور<textarea rows={3} value={manualNote} onChange={(event) => setManualNote(event.target.value)} placeholder="درس، مبحث یا نکته‌ای درباره نتیجه…" /></label>
            <button type="submit" className={styles.primaryButton}><Send size={15} />ارسال برای تأیید مشاور</button>
          </form>
          <section className={styles.card}><div className={styles.cardHeading}><div><span>سوابق</span><h3>نتیجه‌های ثبت‌شده</h3></div></div>{manualResults.map((item) => <article className={styles.questionCard} key={item.id}><div className={styles.questionTop}><strong>{item.examTitle}</strong><span className={item.status === "approved" ? styles.statusApproved : item.status === "rejected" ? styles.statusRejected : styles.kindBadge}>{item.status === "approved" ? "تأیید شد" : item.status === "rejected" ? "رد شد" : "در انتظار بررسی"}</span></div><p>{item.questionCount} سؤال · {item.correctCount} درست · {item.wrongCount} غلط · {item.blankCount} نزده · {item.percent}٪</p>{item.reviewNote && <small>{item.reviewNote}</small>}</article>)}</section>
        </div>
      )}

      {tab === "manual" && isAdvisor && (
          <section className={styles.card}><div className={styles.cardHeading}><div><span>{student?.name ?? "محصل"}</span><h3>بررسی نتایج آزمون خارج از سامانه</h3></div><ShieldCheck size={18} /></div>{visibleManualResults.map((item) => <ManualReview key={item.id} record={item} onReview={async (decision, note) => { if (!advisor) return; await reviewManualExamResult({ advisor, resultId: item.id, decision, note }); toast.success(decision === "approved" ? "نتیجه تأیید شد و به گزارش روز پیوست شد." : "نتیجه رد شد و محصل مطلع شد."); }} />)}{!visibleManualResults.length && <p className={styles.empty}>هنوز نتیجه‌ای برای بررسی ارسال نشده است.</p>}</section>
      )}

      {tab === "exams" && !isAdvisor && activeExam && activeAttempt?.status === "in-progress" && (
        <section className={styles.examSheet}>
          <header className={styles.examToolbar}><div><span>پاسخ‌برگ آزمون</span><h3>{activeExam.title}</h3><small>{activeExam.instructions}</small>{activeExam.deliveryMode === "image-sheet" ? <button type="button" className={styles.sheetDownloadButton} onClick={() => void downloadImageExamSheet(activeExam)} disabled={downloadingSheet}><ArrowDownToLine size={13} />دانلود آزمون و پاسخ‌برگ PDF</button> : <button type="button" className={styles.sheetDownloadButton} onClick={() => void downloadExamAnswerSheet(activeExam.title, activeQuestions)} disabled={downloadingSheet}><ArrowDownToLine size={13} />دانلود پاسخ‌برگ PDF</button>}</div><strong className={secondsLeft < 60 ? styles.timerDanger : styles.timer}><Clock3 size={17} />{formatDuration(secondsLeft)}</strong></header>
          {activeExam.deliveryMode === "image-sheet" && <><div className={styles.sourcePageList}>{(activeExam.sourceImagePages ?? []).map((page, index) => <BlobImage key={index} blob={page} alt={`صفحه آزمون ${index + 1}`} />)}</div><label className={styles.imageUpload}><ImagePlus size={17} />{responseFile ? `پاسخ آماده تحویل: ${responseFile.name}` : "بارگذاری پاسخ‌برگ تکمیل‌شده (عکس یا PDF)"}<input type="file" accept="image/*,application/pdf" onChange={(event) => void chooseResponseFile(event.target.files?.[0])} /></label>{responseFile && <BlobDocument blob={responseFile} name={responseFile.name} />}</>}
          <div className={styles.examProgress}>پاسخ داده‌شده: {Object.values(answerDraft).filter(Boolean).length} از {activeQuestions.length} سؤال · ذخیره خودکار</div>
          {activeQuestions.some((question) => question.kind !== "written") && <section className={styles.omrSheet}><header><div><strong>پاسخ‌برگ تستی</strong><small>پاسخ هر سؤال را با انتخاب خانهٔ متناظر ثبت کنید.</small></div><span>یک پاسخ برای هر سؤال</span></header>{activeQuestions.map((question, index) => question.kind === "written" ? null : <div className={styles.omrRow} key={question.id}><strong>{new Intl.NumberFormat("fa-IR").format(index + 1)}</strong><div>{question.choices.map((choice, choiceIndex) => <label key={choice.id} className={answerDraft[question.id] === choice.id ? styles.omrBubbleSelected : styles.omrBubble} title={question.kind === "true-false" ? choice.text : `گزینه ${String.fromCharCode(65 + choiceIndex)}`}><input type="radio" name={`sheet-${question.id}`} checked={answerDraft[question.id] === choice.id} onChange={() => void saveAnswer(question.id, choice.id)} /><span>{question.kind === "true-false" ? choice.text : String.fromCharCode(65 + choiceIndex)}</span></label>)}</div></div>)}</section>}
          {activeQuestions.map((question, index) => <article className={styles.examQuestion} key={question.id}><div className={styles.questionNumber}>سؤال {index + 1}<span>{question.kind === "written" ? `${question.points} نمره · تشریحی` : "تستی · بدون بارم جداگانه"}</span></div><p>{question.prompt}</p><BlobImage blob={question.imageBlob} alt="تصویر سؤال" />{question.kind === "written" && <textarea className={styles.writtenAnswer} rows={5} value={answerDraft[question.id] ?? ""} onChange={(event) => void saveAnswer(question.id, event.target.value)} placeholder="پاسخ تشریحی را اینجا بنویسید…" />}{savingAnswerId === question.id && <small className={styles.savingHint}>در حال ذخیره…</small>}</article>)}
          <div className={styles.sheetFooter}><span>پس از پایان زمان، پاسخ‌های ذخیره‌شده خودکار ارسال می‌شوند.</span><button type="button" className={styles.primaryButton} disabled={activeExam.deliveryMode === "image-sheet" && !responseFile} onClick={() => void finishExam()}><Check size={15} />تحویل پاسخ‌برگ</button></div>
        </section>
      )}

      {tab === "exams" && !isAdvisor && exams.some((exam) => attempts.some((attempt) => attempt.examId === exam.id && attempt.status === "graded")) && <section className={styles.card}><div className={styles.cardHeading}><div><span>بازخورد مشاور</span><h3>نتایج تصحیح‌شده</h3></div></div>{attempts.filter((attempt) => attempt.status === "graded").map((attempt) => { const exam = exams.find((item) => item.id === attempt.examId); const counts = attempt.correctCount !== undefined ? `${attempt.correctCount} درست · ${attempt.wrongCount ?? 0} غلط · ${attempt.blankCount ?? 0} نزده` : exam?.deliveryMode === "image-sheet" ? "تصحیح پاسخ‌برگ تصویری" : "تصحیح آزمون تشریحی"; return <article key={attempt.id} className={styles.questionCard}><strong>{exam?.title}</strong><p>{counts} · درصد نهایی {attempt.percent}٪</p>{attempt.reviewNote && <small>{attempt.reviewNote}</small>}</article>; })}</section>}

      {reviewingAttemptId && reviewAttempt && reviewExam && (
        <div className={styles.modalBackdrop} onMouseDown={(event) => { if (event.target === event.currentTarget) setReviewingAttemptId(null); }}>
          <form className={styles.reviewDialog} onSubmit={(event) => void gradeAttempt(event)}>
            <header><div><span>تصحیح آزمون</span><h3>{reviewExam.title}</h3></div><button type="button" onClick={() => setReviewingAttemptId(null)} aria-label="بستن"><X size={18} /></button></header>
            {reviewExam.deliveryMode === "image-sheet" ? <><div className={styles.writtenReview}><strong>پاسخ‌برگ محصل · {reviewAttempt.imageResponseName || "فایل پاسخ"}</strong>{reviewAttempt.imageResponseBlob ? <BlobDocument blob={reviewAttempt.imageResponseBlob} name={reviewAttempt.imageResponseName} /> : <p>محصل تا پایان زمان فایلی بارگذاری نکرده است.</p>}</div>{reviewImageIsObjective ? <><p className={styles.scoringNote}>تعداد درست، غلط و نزده را از روی پاسخ‌برگ وارد کنید؛ درصد با نمرهٔ منفی استاندارد محاسبه می‌شود.</p>{reviewImageOptionCounts.map((count) => { const expected = (reviewExam.answerSheetLayout ?? []).filter((question) => (question.kind === "true-false" ? 2 : question.optionCount ?? 4) === count).length; const group = reviewImageCounts[String(count)] ?? { correct: "0", wrong: "0", blank: "0" }; return <div className={styles.imageCountGroup} key={count}><strong>{count} گزینه‌ای <small>{expected} سؤال</small></strong><label>درست<input type="number" min={0} max={expected} value={group.correct} onChange={(event) => setReviewImageCounts((current) => ({ ...current, [String(count)]: { ...(current[String(count)] ?? group), correct: event.target.value } }))} /></label><label>غلط<input type="number" min={0} max={expected} value={group.wrong} onChange={(event) => setReviewImageCounts((current) => ({ ...current, [String(count)]: { ...(current[String(count)] ?? group), wrong: event.target.value } }))} /></label><label>نزده<input type="number" min={0} max={expected} value={group.blank} onChange={(event) => setReviewImageCounts((current) => ({ ...current, [String(count)]: { ...(current[String(count)] ?? group), blank: event.target.value } }))} /></label></div>; })}</> : <label className={styles.field}>درصد نهایی<input type="number" min={0} max={100} value={reviewImagePercent} onChange={(event) => setReviewImagePercent(event.target.value)} /></label>}</> : <>{reviewAttempt.correctCount !== undefined && <p className={styles.scoreSummary}>درست: {reviewAttempt.correctCount} · غلط: {reviewAttempt.wrongCount ?? 0} · نزده: {reviewAttempt.blankCount ?? 0} · درست +۱، غلط −۱/(تعداد گزینه‌ها−۱)، نزده ۰.</p>}{reviewQuestions.filter((question) => question.kind === "written").map((question) => <div className={styles.writtenReview} key={question.id}><strong>{question.prompt}</strong><p>{reviewAttempt.answers[question.id] || "بدون پاسخ"}</p><label className={styles.field}>نمره از {question.points}<input type="number" min={0} max={question.points} value={reviewScores[question.id] ?? 0} onChange={(event) => setReviewScores((current) => ({ ...current, [question.id]: event.target.value }))} /></label></div>)}</>}
            <label className={styles.field}>یادداشت برای محصل<textarea rows={2} value={reviewNote} onChange={(event) => setReviewNote(event.target.value)} /></label>
            <button type="submit" className={styles.primaryButton}><Check size={15} />ثبت نمره و اعلام نتیجه</button>
          </form>
        </div>
      )}
    </section>
  );
}

function ManualReview({ record, onReview }: { record: ManualExamResultRecord; onReview: (decision: "approved" | "rejected", note: string) => Promise<void> }) {
  const [note, setNote] = useState("");
  return <article className={styles.questionCard}><div className={styles.questionTop}><strong>{record.examTitle}</strong><span className={record.status === "submitted" ? styles.kindBadge : record.status === "approved" ? styles.statusApproved : styles.statusRejected}>{record.status === "submitted" ? "در انتظار تأیید" : record.status === "approved" ? "تأییدشده" : "ردشده"}</span></div><p>{record.questionCount} سؤال · {record.correctCount} درست · {record.wrongCount} غلط · {record.blankCount} نزده · {record.percent}٪</p>{record.note && <small>توضیح محصل: {record.note}</small>}{record.status === "submitted" && <><label className={styles.field}>یادداشت مشاور<textarea rows={2} value={note} onChange={(event) => setNote(event.target.value)} /></label><div className={styles.reviewActions}><button type="button" className={styles.primaryButton} onClick={() => void onReview("approved", note)}><Check size={14} />تأیید</button><button type="button" className={styles.rejectButton} onClick={() => void onReview("rejected", note)}><X size={14} />رد</button></div></>}</article>;
}
