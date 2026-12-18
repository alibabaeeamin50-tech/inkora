import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDownToLine, BookOpenCheck, FileImage, Printer, RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useLiveQuery } from "dexie-react-hooks";
import type { CommunityProfileRecord } from "../../storage/models/storage.types";
import { inkoraDB } from "../../storage/db/inkora.db";
import { createImageBasedExam } from "../../counselor-room/exams/services/examService";

import {
  ANSWER_SHEET_QUESTION_KINDS, buildAnswerSheetPdf, downloadBlob, getAnswerSheetQuestionKinds, renderAnswerSheetPreview,
  type AnswerSheetConfig, type AnswerSheetQuestion, type NormalizedAnswerSheetQuestionKind
} from "../answerSheetPdf";
import styles from "./AnswerSheetBuilder.module.css";

type Preset = "multiple-choice" | "true-false" | "long-answer" | "mixed";
const makeQuestions = (count: number, kind: NormalizedAnswerSheetQuestionKind = "multiple-choice"): AnswerSheetQuestion[] =>
  Array.from({ length: count }, () => ({ kind, kinds: [kind], optionCount: 4, points: 1, prompt: "" }));

const ANSWER_KIND_LABELS: Record<NormalizedAnswerSheetQuestionKind, string> = {
  "multiple-choice": "تستی",
  "true-false": "درست / نادرست",
  "short-answer": "پاسخ کوتاه",
  "long-answer": "پاسخ تشریحی بلند",
  "fill-blanks": "چند موردی / جای خالی"
};

function PreviewCanvas({ config }: { config: AnswerSheetConfig }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const source = renderAnswerSheetPreview(config);
    const target = canvasRef.current;
    if (!target) return;
    target.width = source.width;
    target.height = source.height;
    const context = target.getContext("2d");
    context?.drawImage(source, 0, 0);
  }, [config]);
  return <canvas ref={canvasRef} className={styles.previewCanvas} aria-label="پیش‌نمایش پاسخ‌برگ" />;
}

export function AnswerSheetBuilder({ profile }: { profile: CommunityProfileRecord }) {
  const [title, setTitle] = useState("پاسخ‌برگ آزمون");
  const [institute, setInstitute] = useState("");
  const [subject, setSubject] = useState("");
  const [examDate, setExamDate] = useState("");
  const [paperSize, setPaperSize] = useState<"A4" | "A5">("A4");
  const [includeIdentityFields, setIncludeIdentityFields] = useState(true);
  const [questionCount, setQuestionCount] = useState(10);
  const [preset, setPreset] = useState<Preset>("multiple-choice");
  const [defaultOptionCount, setDefaultOptionCount] = useState(4);
  const [questions, setQuestions] = useState<AnswerSheetQuestion[]>(makeQuestions(10));
  const [sourceImages, setSourceImages] = useState<File[]>([]);
  const [generating, setGenerating] = useState(false);
  const [studentId, setStudentId] = useState("");
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [assigning, setAssigning] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageUrls = useMemo(() => sourceImages.map((file) => ({ file, url: URL.createObjectURL(file) })), [sourceImages]);
  const linkedStudents = useLiveQuery(async () => {
    const links = (await inkoraDB.consultationLinks.toArray()).filter((link) => link.advisorProfileId === profile.id);
    const profiles = await inkoraDB.communityProfiles.bulkGet(links.map((link) => link.studentProfileId));
    return profiles.filter((item): item is CommunityProfileRecord => Boolean(item && item.role === "student"));
  }, [profile.id]) ?? [];

  useEffect(() => () => imageUrls.forEach(({ url }) => URL.revokeObjectURL(url)), [imageUrls]);

  const config: AnswerSheetConfig = useMemo(() => ({
    title, institute, subject, date: examDate, pageSize: paperSize,
    includeIdentityFields,
    layoutMode: questions.length && questions.every((question) => getAnswerSheetQuestionKinds(question).every((kind) => kind === "multiple-choice" || kind === "true-false")) ? "test-bubbles" : "written",
    questions: questions.map((question) => {
      const kinds = getAnswerSheetQuestionKinds(question);
      const hasWrittenAnswers = kinds.some((kind) => kind !== "multiple-choice" && kind !== "true-false");
      return { ...question, kind: kinds[0] ?? question.kind, kinds, points: hasWrittenAnswers ? question.points : undefined };
    }),
    sourceImages
  }), [title, institute, subject, examDate, paperSize, includeIdentityFields, questions, sourceImages]);

  const changeCount = (value: number) => {
    const count = Math.max(1, Math.min(100, Math.floor(value || 1)));
    setQuestionCount(count);
    const kind = preset === "long-answer" ? "long-answer" : preset === "true-false" ? "true-false" : "multiple-choice";
    setQuestions((current) => Array.from({ length: count }, (_, index) => current[index] ?? {
      kind, kinds: [kind],
      optionCount: defaultOptionCount, points: 1, prompt: "", longAnswerLines: 4, answerLineStyle: "solid"
    }));
  };

  const applyPreset = (next: Preset) => {
    setPreset(next);
    if (next !== "mixed") {
      setQuestions((current) => current.map((question) => ({
        ...question, kind: next, kinds: [next],
        optionCount: defaultOptionCount
      })));
    }
  };

  const updateQuestion = (index: number, patch: Partial<AnswerSheetQuestion>) => {
    setQuestions((current) => current.map((question, itemIndex) => itemIndex === index ? { ...question, ...patch } : question));
  };

  const toggleQuestionKind = (index: number, kind: NormalizedAnswerSheetQuestionKind, checked: boolean) => {
    const question = questions[index];
    if (!question) return;
    const currentKinds = getAnswerSheetQuestionKinds(question);
    const nextKinds = checked
      ? [...currentKinds, kind]
      : currentKinds.filter((item) => item !== kind);
    if (!nextKinds.length) {
      toast.error("برای هر سؤال دست‌کم یک نوع پاسخ انتخاب کنید.");
      return;
    }
    updateQuestion(index, { kind: nextKinds[0], kinds: nextKinds });
  };

  const handleImages = (files: FileList | null) => {
    if (!files) return;
    const next = Array.from(files);
    if (next.some((file) => !file.type.startsWith("image/"))) {
      toast.error("فقط تصویرهای آزمون را انتخاب کنید.");
      return;
    }
    if (sourceImages.length + next.length > 10 || [...sourceImages, ...next].reduce((sum, file) => sum + file.size, 0) > 60 * 1024 * 1024) {
      toast.error("حداکثر ۱۰ تصویر با حجم مجموع ۶۰ مگابایت می‌توانید پیوست کنید.");
      return;
    }
    setSourceImages((current) => [...current, ...next]);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleDownload = async () => {
    setGenerating(true);
    try {
      const pdf = await buildAnswerSheetPdf(config);
      const safeName = (title.trim() || "answer-sheet").replace(/[\\/:*?"<>|]/g, "-").slice(0, 70);
      downloadBlob(pdf, `${safeName}.pdf`);
      toast.success("پاسخ‌برگ PDF دانلود شد.");
    } catch (error) {
      console.error("Generating an answer sheet failed:", error);
      toast.error(error instanceof Error ? error.message : "ساخت PDF ناموفق بود.");
    } finally { setGenerating(false); }
  };

  const handleAssignExam = async () => {
    const selectedStudent = linkedStudents.find((item) => item.id === studentId);
    if (!selectedStudent) { toast.error("یک محصل متصل به حساب خود انتخاب کنید."); return; }
    if (!sourceImages.length) { toast.error("برای آزمون تصویری، دست‌کم یک صفحهٔ سؤال پیوست کنید."); return; }
    setAssigning(true);
    try {
      await createImageBasedExam({
        advisor: profile, student: selectedStudent, title, instructions: `پاسخ‌برگ را دانلود کنید، روی آن پاسخ دهید و تصویر یا PDF پاسخ را تا پایان زمان بارگذاری کنید.`,
        durationMinutes, pages: sourceImages,
        layout: questions.map((question) => ({
          ...question,
          kind: getAnswerSheetQuestionKinds(question)[0],
          kinds: getAnswerSheetQuestionKinds(question),
          points: getAnswerSheetQuestionKinds(question).some((kind) => kind !== "multiple-choice" && kind !== "true-false") ? question.points : undefined
        }))
      });
      toast.success(`آزمون زمان‌دار برای ${selectedStudent.name} ارسال شد.`);
    } catch (error) { toast.error(error instanceof Error ? error.message : "ارسال آزمون ناموفق بود."); }
    finally { setAssigning(false); }
  };

  return (
    <main className={styles.page} dir="rtl">
      <header className={styles.pageHeader}>
        <span className={styles.headerIcon}><BookOpenCheck size={23} /></span>
        <div><small>ابزار مستقل آموزشی</small><h1>پاسخ‌برگ‌ساز</h1><p>برای آزمون‌های سامانه یا آزمون‌های تصویریِ مؤسسه‌های دیگر</p></div>
        <button type="button" className={styles.downloadTop} onClick={() => void handleDownload()} disabled={generating}><ArrowDownToLine size={17} />{generating ? "در حال ساخت PDF…" : "دانلود PDF"}</button>
      </header>

      <div className={styles.layout}>
        <section className={styles.controls}>
          <article className={styles.panel}>
            <div className={styles.panelHeading}><span>۱</span><div><h2>مشخصات آزمون</h2><p>عنوان و سربرگ پاسخ‌برگ را تنظیم کنید.</p></div></div>
            <div className={styles.fieldsGrid}>
              <label>عنوان آزمون<input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="مثلاً آزمون جامع زیست" /></label>
              <label>مؤسسه یا مدرسه<input value={institute} onChange={(event) => setInstitute(event.target.value)} placeholder="نام مؤسسه (اختیاری)" /></label>
              <label>درس<input value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="مثلاً ریاضی" /></label>
              <label>تاریخ آزمون<input value={examDate} onChange={(event) => setExamDate(event.target.value)} placeholder="مثلاً ۱۴۰۵/۰۹/۲۵" /></label>
            </div>
            <div className={styles.inlineOptions}>
              <label>اندازه کاغذ<select value={paperSize} onChange={(event) => setPaperSize(event.target.value as "A4" | "A5")}><option value="A4">A4</option><option value="A5">A5</option></select></label>
              <label className={styles.checkLabel}><input type="checkbox" checked={includeIdentityFields} onChange={(event) => setIncludeIdentityFields(event.target.checked)} /> جای نام و شماره داوطلب</label>
            </div>
          </article>

          <article className={styles.panel}>
            <div className={styles.panelHeading}><span>۲</span><div><h2>ساختار سؤال‌ها</h2><p>برای آزمون تصویری، تعداد را مطابق برگهٔ آزمون وارد کنید.</p></div></div>
            <div className={styles.fieldsGrid}>
              <label>تعداد سؤال<input type="number" min={1} max={100} value={questionCount} onChange={(event) => changeCount(Number(event.target.value))} /></label>
              <label>قالب پیش‌فرض<select value={preset} onChange={(event) => applyPreset(event.target.value as Preset)}><option value="multiple-choice">چهارگزینه‌ای</option><option value="true-false">درست / نادرست</option><option value="long-answer">پاسخ تشریحی بلند</option><option value="mixed">ترکیبی؛ تنظیم هر سؤال جداگانه</option></select></label>
            </div>
            {(preset === "multiple-choice" || preset === "mixed") && <label className={styles.optionCount}>گزینه‌های پیش‌فرض<select value={defaultOptionCount} onChange={(event) => { const count = Number(event.target.value); setDefaultOptionCount(count); if (preset === "multiple-choice") setQuestions((current) => current.map((question) => ({ ...question, optionCount: count }))); }}><option value={2}>۲ گزینه</option><option value={3}>۳ گزینه</option><option value={4}>۴ گزینه</option><option value={5}>۵ گزینه</option><option value={6}>۶ گزینه</option></select></label>}
            <div className={styles.questionEditor}>
              {questions.map((question, index) => <div className={styles.questionEditorRow} key={index}>
                <div className={styles.questionEditorHeader}>
                  <strong>{new Intl.NumberFormat("fa-IR").format(index + 1)}</strong>
                  <input className={styles.promptInput} value={question.prompt ?? ""} onChange={(event) => updateQuestion(index, { prompt: event.target.value })} placeholder="متن یا عنوان سؤال (اختیاری)" aria-label={`متن سؤال ${index + 1}`} />
                </div>
                <fieldset className={styles.answerKindFieldset}>
                  <legend>نوع پاسخ (چند انتخابی)</legend>
                  <div className={styles.answerKindChoices}>
                    {ANSWER_SHEET_QUESTION_KINDS.map((kind) => (
                      <label key={kind}>
                        <input type="checkbox" checked={getAnswerSheetQuestionKinds(question).includes(kind)} onChange={(event) => toggleQuestionKind(index, kind, event.target.checked)} />
                        {ANSWER_KIND_LABELS[kind]}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <div className={styles.questionOptions}>
                  {getAnswerSheetQuestionKinds(question).includes("multiple-choice") && <label>تعداد گزینه<select aria-label={`تعداد گزینه سؤال ${index + 1}`} value={question.optionCount ?? defaultOptionCount} onChange={(event) => updateQuestion(index, { optionCount: Number(event.target.value) })}><option value={2}>۲</option><option value={3}>۳</option><option value={4}>۴</option><option value={5}>۵</option><option value={6}>۶</option></select></label>}
                  {getAnswerSheetQuestionKinds(question).includes("short-answer") && <>
                    <label>بخش‌های پاسخ کوتاه<select aria-label={`تعداد پاسخ کوتاه سؤال ${index + 1}`} value={question.shortAnswerParts ?? 1} onChange={(event) => updateQuestion(index, { shortAnswerParts: Number(event.target.value) })}>{Array.from({ length: 8 }, (_, i) => <option value={i + 1} key={i}>{i + 1}</option>)}</select></label>
                    <label>خط هر بخش<select aria-label={`خط پاسخ کوتاه سؤال ${index + 1}`} value={question.shortAnswerLines ?? 1} onChange={(event) => updateQuestion(index, { shortAnswerLines: Number(event.target.value) as 1 | 2 })}><option value={1}>یک خط</option><option value={2}>دو خط</option></select></label>
                    <label>جای پاسخ کوتاه<select aria-label={`جای پاسخ کوتاه سؤال ${index + 1}`} value={question.shortAnswerPlacement ?? "beside"} onChange={(event) => updateQuestion(index, { shortAnswerPlacement: event.target.value as "below" | "beside" })}><option value="below">زیر مورد فعلی</option><option value="beside">روبه‌روی مورد فعلی</option></select></label>
                  </>}
                  {getAnswerSheetQuestionKinds(question).includes("long-answer") && <>
                    <label>خط پاسخ بلند<select aria-label={`تعداد خط پاسخ بلند سؤال ${index + 1}`} value={question.longAnswerLines ?? 4} onChange={(event) => updateQuestion(index, { longAnswerLines: Number(event.target.value) })}>{[0, 3, 4, 5, 6, 7, 8].map((n) => <option key={n} value={n}>{n === 0 ? "بدون خط" : `${n} خط`}</option>)}</select></label>
                    <label>سبک خط<select aria-label={`سبک خط پاسخ سؤال ${index + 1}`} value={question.answerLineStyle ?? "solid"} onChange={(event) => updateQuestion(index, { answerLineStyle: event.target.value as "solid" | "dashed" | "none" })}><option value="solid">پیوسته</option><option value="dashed">خط‌چین</option><option value="none">کادر خالی</option></select></label>
                  </>}
                  {getAnswerSheetQuestionKinds(question).includes("fill-blanks") && <label>جای خالی<select aria-label={`تعداد جای خالی سؤال ${index + 1}`} value={question.blankCount ?? 3} onChange={(event) => updateQuestion(index, { blankCount: Number(event.target.value) })}>{Array.from({ length: 8 }, (_, i) => <option value={i + 1} key={i}>{i + 1}</option>)}</select></label>}
                  {getAnswerSheetQuestionKinds(question).some((kind) => kind !== "multiple-choice" && kind !== "true-false") && <label>بارم<input className={styles.pointsInput} type="number" min={0.25} max={100} step={0.25} aria-label={`بارم سؤال ${index + 1}`} value={question.points ?? 1} onChange={(event) => updateQuestion(index, { points: Number(event.target.value) })} /></label>}
                </div>
              </div>)}
            </div>
            <div className={styles.sheetStats}><span>{questions.filter((question) => getAnswerSheetQuestionKinds(question).includes("multiple-choice")).length} تستی</span><span>{questions.filter((question) => getAnswerSheetQuestionKinds(question).includes("true-false")).length} درست/نادرست</span><span>{questions.filter((question) => getAnswerSheetQuestionKinds(question).includes("short-answer")).length} پاسخ کوتاه</span><span>{questions.filter((question) => getAnswerSheetQuestionKinds(question).includes("long-answer")).length} پاسخ بلند</span><span>بارم تشریحی {questions.filter((question) => getAnswerSheetQuestionKinds(question).some((kind) => kind === "short-answer" || kind === "long-answer" || kind === "fill-blanks")).reduce((sum, question) => sum + (question.points ?? 0), 0).toLocaleString("fa-IR")}</span></div>
          </article>

          <article className={styles.panel}>
            <div className={styles.panelHeading}><span>۴</span><div><h2>تعریف آزمون زمان‌دار برای محصل</h2><p>صفحه‌های پیوست‌شده برای محصل باز می‌شوند؛ پاسخ او برای تصحیح مشاور ذخیره می‌شود.</p></div></div>
            <div className={styles.fieldsGrid}>
              <label>محصل<select value={studentId} onChange={(event) => setStudentId(event.target.value)}><option value="">انتخاب محصل متصل</option>{linkedStudents.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
              <label>زمان آزمون به دقیقه<input type="number" min={1} max={240} value={durationMinutes} onChange={(event) => setDurationMinutes(Number(event.target.value))} /></label>
            </div>
            <button type="button" className={styles.downloadButton} disabled={assigning || !sourceImages.length || !linkedStudents.length} onClick={() => void handleAssignExam()}><BookOpenCheck size={17} />{assigning ? "در حال ارسال آزمون…" : "ارسال آزمون تصویری زمان‌دار"}</button>
            {!linkedStudents.length && <p className={styles.imageNote}>هنوز محصلی به حساب شما متصل نشده است.</p>}
          </article>

          <article className={styles.panel}>
            <div className={styles.panelHeading}><span>۳</span><div><h2>تصویرهای آزمون (اختیاری)</h2><p>اسکن یا عکس آزمون را اضافه کن تا بعد از پاسخ‌برگ در همان PDF بیاید.</p></div></div>
            <button type="button" className={styles.uploadButton} onClick={() => fileInputRef.current?.click()}><FileImage size={17} />افزودن تصویر یا صفحهٔ اسکن‌شده<input ref={fileInputRef} type="file" accept="image/*" multiple onChange={(event) => handleImages(event.target.files)} /></button>
            <div className={styles.sourceImages}>{imageUrls.map(({ file, url }, index) => <div key={`${file.name}-${file.lastModified}`}><img src={url} alt={`صفحه ${index + 1} آزمون`} /><span>{file.name}</span><button type="button" aria-label={`حذف ${file.name}`} onClick={() => setSourceImages((current) => current.filter((item) => item !== file))}><Trash2 size={14} /></button></div>)}</div>
            <p className={styles.imageNote}>تصویرها به انتهای PDF پیوست می‌شوند. برای برگهٔ اسکن‌شده، تعداد و نوع سؤال‌ها را در مرحلهٔ قبل وارد کن؛ محتوای تصویر به‌طور خودکار بازخوانی نمی‌شود.</p>
          </article>
        </section>

        <aside className={styles.previewPanel}>
          <div className={styles.previewHeading}><div><small>پیش‌نمایش زنده</small><h2>{title || "پاسخ‌برگ آزمون"}</h2></div><span>{paperSize} · {questions.length} سؤال</span></div>
          <PreviewCanvas config={config} />
          <div className={styles.previewFoot}>
            <p>صفحه‌های پاسخ‌برگ به‌صورت خودکار بر اساس تعداد و نوع سؤال ساخته می‌شوند.</p>
            <button type="button" onClick={() => { setTitle("پاسخ‌برگ آزمون"); setInstitute(""); setSubject(""); setExamDate(""); setPaperSize("A4"); setIncludeIdentityFields(true); setQuestionCount(10); setPreset("multiple-choice"); setDefaultOptionCount(4); setQuestions(makeQuestions(10)); setSourceImages([]); }}><RotateCcw size={14} />شروع دوباره</button>
          </div>
          <button type="button" className={styles.downloadButton} onClick={() => void handleDownload()} disabled={generating}><ArrowDownToLine size={17} />{generating ? "در حال ساخت PDF…" : "ساخت و دانلود پاسخ‌برگ PDF"}</button>
          <button type="button" className={styles.printButton} onClick={() => window.print()}><Printer size={15} />چاپ پیش‌نمایش</button>
        </aside>
      </div>
    </main>
  );
}
