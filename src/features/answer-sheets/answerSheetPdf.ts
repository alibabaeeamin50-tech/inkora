

export type AnswerSheetQuestionKind = "multiple-choice" | "true-false" | "short-answer" | "long-answer" | "fill-blanks" | "written";
export type NormalizedAnswerSheetQuestionKind = Exclude<AnswerSheetQuestionKind, "written">;
export const ANSWER_SHEET_QUESTION_KINDS: readonly NormalizedAnswerSheetQuestionKind[] = [
  "multiple-choice", "true-false", "short-answer", "long-answer", "fill-blanks"
];
export interface AnswerSheetQuestion {
  kind: AnswerSheetQuestionKind;
  kinds?: NormalizedAnswerSheetQuestionKind[];
  optionCount?: number;
  points?: number;
  prompt?: string;
  shortAnswerParts?: number;
  shortAnswerLines?: 1 | 2;
  shortAnswerPlacement?: "below" | "beside";
  longAnswerLines?: number;
  answerLineStyle?: "solid" | "dashed" | "none";
  blankCount?: number;
}
export interface AnswerSheetConfig {
  title: string;
  institute: string;
  subject: string;
  date: string;
  pageSize: "A4" | "A5";
  includeIdentityFields: boolean;
  questions: AnswerSheetQuestion[];
  sourceImages?: File[];
  layoutMode?: "written" | "test-bubbles";
}

export interface AnswerSheetPageQuestion {
  question: AnswerSheetQuestion;
  number: number;
  showPrompt: boolean;
  showTypeLabels: boolean;
}

const PAGE_SIZES = { A4: [595.28, 841.89], A5: [419.53, 595.28] } as const;
const SCALE = 2.5;
const FONT = '"Vazirmatn Variable", Tahoma, sans-serif';
const ANSWER_TYPE_LABELS: Record<NormalizedAnswerSheetQuestionKind, string> = {
  "multiple-choice": "چهارگزینه‌ای",
  "true-false": "درست / نادرست",
  "short-answer": "پاسخ کوتاه",
  "long-answer": "پاسخ تشریحی",
  "fill-blanks": "چند موردی / جای خالی"
};

export function getAnswerSheetQuestionKinds(question: Pick<AnswerSheetQuestion, "kind" | "kinds">): NormalizedAnswerSheetQuestionKind[] {
  const kinds = question.kinds?.length ? question.kinds : [question.kind];
  const normalizedKinds: NormalizedAnswerSheetQuestionKind[] = kinds.map((kind) => kind === "written" ? "long-answer" : kind);
  return [...new Set(normalizedKinds)];
}

function answerLineCount(question: AnswerSheetQuestion, pageSize: AnswerSheetConfig["pageSize"]) {
  return Math.max(0, Math.min(8, question.longAnswerLines ?? (pageSize === "A4" ? 4 : 3)));
}

export function answerSheetQuestionHeight(
  question: AnswerSheetQuestion,
  pageSize: AnswerSheetConfig["pageSize"],
  layoutMode: AnswerSheetConfig["layoutMode"] = "written",
  showPrompt = true,
  showTypeLabels = false
): number {
  const kinds = getAnswerSheetQuestionKinds(question);
  let cursor = showPrompt && question.prompt ? 30 : 14;
  for (const kind of kinds) {
    if (showTypeLabels) cursor += 12;
    if (kind === "multiple-choice" || kind === "true-false") {
      cursor += layoutMode === "test-bubbles" ? 25 : 34;
    } else if (kind === "short-answer") {
      const count = Math.max(1, Math.min(8, question.shortAnswerParts ?? 1));
      const lines = Math.max(1, Math.min(2, question.shortAnswerLines ?? 1));
      cursor += question.shortAnswerPlacement === "below"
        ? count * (12 + lines * 13)
        : 17 + lines * 13;
    } else if (kind === "long-answer") {
      cursor += Math.max(18, 8 + answerLineCount(question, pageSize) * 15);
    } else if (kind === "fill-blanks") {
      cursor += 39;
    }
    cursor += 4;
  }
  return Math.max(46, cursor + 6);
}

function createSheetCanvas(config: AnswerSheetConfig, pageQuestions: AnswerSheetPageQuestion[], pageNumber: number, pageCount: number, scale = SCALE) {
  const [width, height] = PAGE_SIZES[config.pageSize];
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("ساخت پیش‌نمایش پاسخ‌برگ در این مرورگر ممکن نیست.");
  context.scale(scale, scale);
  context.fillStyle = "#fff";
  context.fillRect(0, 0, width, height);
  context.strokeStyle = "#20242c";
  context.fillStyle = "#141821";
  context.lineWidth = 0.8;
  context.direction = "rtl";
  context.textBaseline = "middle";

  const margin = config.pageSize === "A4" ? 32 : 23;
  const right = width - margin;
  const left = margin;
  const contentWidth = width - margin * 2;
  const drawText = (text: string, x: number, y: number, size: number, align: CanvasTextAlign = "right", weight = 400, color = "#141821") => {
    context.font = `${weight} ${size}px ${FONT}`;
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(text, x, y, contentWidth);
  };
  const roundedBox = (x: number, y: number, boxWidth: number, boxHeight: number, radius = 6) => {
    context.beginPath();
    context.roundRect(x, y, boxWidth, boxHeight, radius);
    context.stroke();
  };

  context.strokeStyle = "#20242c";
  roundedBox(left, 22, contentWidth, config.includeIdentityFields ? 108 : 81, 5);
  drawText(config.institute.trim() || "پاسخ‌برگ آزمون", right - 12, 39, 9, "right", 700);
  drawText(config.title.trim() || "آزمون", width / 2, 55, config.pageSize === "A4" ? 17 : 13, "center", 700);
  const meta = [config.subject && `درس: ${config.subject}`, config.date && `تاریخ: ${config.date}`].filter(Boolean).join("     ·     ");
  if (meta) drawText(meta, width / 2, 73, 8, "center", 400, "#424956");
  if (config.includeIdentityFields) {
    const fieldY = 99;
    drawText("نام و نام خانوادگی:", right - 12, fieldY, 8);
    context.beginPath(); context.moveTo(right - 115, fieldY + 9); context.lineTo(right - contentWidth * .52, fieldY + 9); context.stroke();
    drawText("شماره داوطلب:", left + contentWidth * .46, fieldY, 8);
    context.beginPath(); context.moveTo(left + 15, fieldY + 9); context.lineTo(left + contentWidth * .31, fieldY + 9); context.stroke();
  }
  drawText(pageCount > 1 ? `پاسخ‌برگ · صفحه ${pageNumber} از ${pageCount}` : "پاسخ‌برگ", right, config.includeIdentityFields ? 144 : 116, 9, "right", 700, "#4e5867");
  if (config.layoutMode === "test-bubbles") drawText("برای هر سؤال، دایرهٔ گزینهٔ انتخابی را علامت بزنید.", left, config.includeIdentityFields ? 144 : 116, 7, "left", 400, "#646b76");

  let y = config.includeIdentityFields ? 162 : 134;
  const numberColumn = config.pageSize === "A4" ? 36 : 29;
  const pointsColumn = config.layoutMode === "test-bubbles" ? 0 : config.pageSize === "A4" ? 39 : 32;
  for (const { question, number, showPrompt, showTypeLabels } of pageQuestions) {
    const kinds = getAnswerSheetQuestionKinds(question);
    const rowHeight = answerSheetQuestionHeight(question, config.pageSize, config.layoutMode, showPrompt, showTypeLabels);
    context.strokeStyle = "#9aa1ab";
    roundedBox(left, y, contentWidth, rowHeight, 4);
    context.fillStyle = "#f4f5f7";
    context.fillRect(right - numberColumn, y, numberColumn, rowHeight);
    context.beginPath(); context.moveTo(right - numberColumn, y); context.lineTo(right - numberColumn, y + rowHeight); context.stroke();
    if (pointsColumn) {
      context.fillStyle = "#f4f5f7";
      context.fillRect(left, y, pointsColumn, rowHeight);
      context.beginPath(); context.moveTo(left + pointsColumn, y); context.lineTo(left + pointsColumn, y + rowHeight); context.stroke();
      if (question.points !== undefined) drawText(`${question.points}`, left + pointsColumn / 2, y + rowHeight / 2, 7, "center", 700, "#424956");
    }
    drawText(new Intl.NumberFormat("fa-IR").format(number), right - numberColumn / 2, y + rowHeight / 2, 9, "center", 700);
    const answerRight = right - numberColumn - 10;
    const answerLeft = left + pointsColumn + 10;
    if (showPrompt && question.prompt) drawText(question.prompt, answerRight, y + 13, 7, "right", 400, "#4b5360");
    let cursor = y + (showPrompt && question.prompt ? 30 : 14);
    const answerWidth = answerRight - answerLeft;
    for (const kind of kinds) {
      if (showTypeLabels) {
        drawText(ANSWER_TYPE_LABELS[kind], answerRight, cursor + 2, 6, "right", 700, "#646b76");
        cursor += 12;
      }
      if (kind === "long-answer") {
        const lines = answerLineCount(question, config.pageSize);
        context.strokeStyle = "#aeb5bf";
        context.setLineDash(question.answerLineStyle === "dashed" ? [3, 3] : []);
        for (let line = 0; question.answerLineStyle !== "none" && line < lines; line += 1) {
          const lineY = cursor + 7 + line * 15;
          context.beginPath(); context.moveTo(answerLeft, lineY); context.lineTo(answerRight, lineY); context.stroke();
        }
        context.setLineDash([]);
        cursor += Math.max(18, 8 + lines * 15);
      } else if (kind === "short-answer") {
        const count = Math.max(1, Math.min(8, question.shortAnswerParts ?? 1));
        const lines = Math.max(1, Math.min(2, question.shortAnswerLines ?? 1));
        context.strokeStyle = "#aeb5bf";
        if (question.shortAnswerPlacement === "below") {
          for (let index = 0; index < count; index += 1) {
            const partY = cursor + index * (12 + lines * 13);
            drawText(`${String.fromCharCode(0x627 + index)})`, answerRight, partY + 4, 7, "right", 500);
            for (let line = 0; line < lines; line += 1) {
              const lineY = partY + 13 + line * 13;
              context.beginPath(); context.moveTo(answerLeft + 5, lineY); context.lineTo(answerRight - 20, lineY); context.stroke();
            }
          }
          cursor += count * (12 + lines * 13);
        } else {
          const gap = answerWidth / count;
          for (let index = 0; index < count; index += 1) {
            const xRight = answerRight - index * gap;
            drawText(`${String.fromCharCode(0x627 + index)})`, xRight - 4, cursor + 4, 7, "right", 500);
            for (let line = 0; line < lines; line += 1) {
              const lineY = cursor + 13 + line * 13;
              context.beginPath(); context.moveTo(xRight - gap + 5, lineY); context.lineTo(xRight - 23, lineY); context.stroke();
            }
          }
          cursor += 17 + lines * 13;
        }
      } else if (kind === "fill-blanks") {
        const count = Math.max(1, Math.min(8, question.blankCount ?? 3));
        const gap = answerWidth / count;
        context.strokeStyle = "#aeb5bf";
        for (let index = 0; index < count; index += 1) {
          const xRight = answerRight - index * gap;
          drawText(`${String.fromCharCode(0x627 + index)})`, xRight - 3, cursor + 12, 7, "right", 500);
          context.beginPath(); context.moveTo(xRight - gap + 5, cursor + 24); context.lineTo(xRight - 23, cursor + 24); context.stroke();
        }
        cursor += 39;
      } else {
        const count = kind === "true-false" ? 2 : Math.max(2, Math.min(6, question.optionCount ?? 4));
        const isBubbleLayout = config.layoutMode === "test-bubbles";
        const centerY = cursor + (isBubbleLayout ? 12 : 9);
        const gap = Math.min(isBubbleLayout ? 92 : config.pageSize === "A4" ? 66 : 48, answerWidth / count);
        for (let option = 0; option < count; option += 1) {
          const centerX = isBubbleLayout
            ? answerRight - option * gap - gap / 2
            : answerRight - option * gap - 10;
          const radius = config.pageSize === "A4" ? 6.1 : 5.2;
          context.beginPath();
          if (isBubbleLayout) {
            const label = kind === "true-false" ? (option === 0 ? "درست" : "نادرست") : String.fromCharCode(0x627 + option);
            context.arc(centerX + 16, centerY, radius, 0, Math.PI * 2); context.stroke();
            drawText(label, centerX - 2, centerY, 7, "right", 500, "#424956");
          } else {
            context.arc(centerX, centerY, radius, 0, Math.PI * 2); context.stroke();
            drawText(kind === "true-false" ? (option === 0 ? "درست" : "نادرست") : String.fromCharCode(65 + option), centerX, centerY + 17, 6, "center", 400, "#424956");
          }
        }
        cursor += isBubbleLayout ? 25 : 34;
      }
      cursor += 4;
    }
    y += rowHeight + 4;
  }

  context.strokeStyle = "#9aa1ab";
  context.beginPath(); context.moveTo(left, height - 23); context.lineTo(right, height - 23); context.stroke();
  drawText(`${pageNumber} / ${pageCount}`, width / 2, height - 14, 7, "center", 400, "#737b87");
  return canvas;
}

export function paginateAnswerSheetQuestions(config: AnswerSheetConfig) {
  const [_, height] = PAGE_SIZES[config.pageSize];
  const initialY = config.includeIdentityFields ? 162 : 134;
  const bottom = height - 31;
  const maxQuestionHeight = bottom - initialY;
  const pages: AnswerSheetPageQuestion[][] = [[]];
  let y = initialY;
  config.questions.forEach((question, index) => {
    const kinds = getAnswerSheetQuestionKinds(question);
    const groups: NormalizedAnswerSheetQuestionKind[][] = [];
    let remaining = [...kinds];
    while (remaining.length) {
      const group: NormalizedAnswerSheetQuestionKind[] = [];
      for (const kind of remaining) {
        const candidateKinds = [...group, kind];
        const candidate = { ...question, kind: candidateKinds[0], kinds: candidateKinds };
        if (group.length && answerSheetQuestionHeight(candidate, config.pageSize, config.layoutMode, !groups.length, kinds.length > 1) > maxQuestionHeight) break;
        group.push(kind);
      }
      if (!group.length) group.push(remaining[0]);
      groups.push(group);
      remaining = remaining.slice(group.length);
    }

    groups.forEach((group, groupIndex) => {
      const pageQuestion: AnswerSheetPageQuestion = {
        question: { ...question, kind: group[0], kinds: group },
        number: index + 1,
        showPrompt: groupIndex === 0,
        showTypeLabels: kinds.length > 1
      };
      const rowHeight = answerSheetQuestionHeight(pageQuestion.question, config.pageSize, config.layoutMode, pageQuestion.showPrompt, pageQuestion.showTypeLabels);
      if (pages[pages.length - 1].length && y + rowHeight > bottom) { pages.push([]); y = initialY; }
      pages[pages.length - 1].push(pageQuestion);
      y += rowHeight + 4;
    });
  });
  return pages.length ? pages : [[]];
}

function canvasPngBytes(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  return new Promise((resolve, reject) => canvas.toBlob(async (blob) => {
    if (!blob) { reject(new Error("تبدیل صفحه پاسخ‌برگ به تصویر ناموفق بود.")); return; }
    resolve(new Uint8Array(await blob.arrayBuffer()));
  }, "image/png"));
}

async function fileToPng(file: File): Promise<Uint8Array> {
  const bitmap = await createImageBitmap(file);
  const [pageWidth, pageHeight] = PAGE_SIZES.A4;
  const scale = Math.min((pageWidth * SCALE) / bitmap.width, (pageHeight * SCALE) / bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("پردازش تصویر آزمون ممکن نیست.");
  context.fillStyle = "#fff"; context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvasPngBytes(canvas);
}

export function renderAnswerSheetPreview(config: AnswerSheetConfig, scale = 1.15): HTMLCanvasElement {
  const pages = paginateAnswerSheetQuestions(config);
  return createSheetCanvas(config, pages[0] ?? [], 1, pages.length, scale);
}

export async function buildAnswerSheetPdf(config: AnswerSheetConfig): Promise<Blob> {
  await document.fonts?.ready;
  const { PDFDocument } = await import("pdf-lib");
  const pages = paginateAnswerSheetQuestions(config);
  const pdf = await PDFDocument.create();
  const [width, height] = PAGE_SIZES[config.pageSize];
  for (let index = 0; index < pages.length; index += 1) {
    const canvas = createSheetCanvas(config, pages[index], index + 1, pages.length);
    const image = await pdf.embedPng(await canvasPngBytes(canvas));
    const page = pdf.addPage([width, height]);
    page.drawImage(image, { x: 0, y: 0, width, height });
  }
  for (const source of config.sourceImages ?? []) {
    const image = await pdf.embedPng(await fileToPng(source));
    const page = pdf.addPage([PAGE_SIZES.A4[0], PAGE_SIZES.A4[1]]);
    const padding = 22;
    const scale = Math.min((PAGE_SIZES.A4[0] - padding * 2) / image.width, (PAGE_SIZES.A4[1] - padding * 2 - 20) / image.height);
    const drawWidth = image.width * scale;
    const drawHeight = image.height * scale;
    page.drawImage(image, { x: (PAGE_SIZES.A4[0] - drawWidth) / 2, y: (PAGE_SIZES.A4[1] - drawHeight) / 2, width: drawWidth, height: drawHeight });
  }
  const pdfBytes = new Uint8Array(await pdf.save());
  return new Blob([pdfBytes.buffer as ArrayBuffer], { type: "application/pdf" });
}

export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
