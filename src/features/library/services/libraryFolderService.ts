import { nanoid } from "nanoid";

import type { DocumentFolderRecord } from "../../documents/models/document.types";
import { inkoraDB } from "../../storage/db/inkora.db";

export const FOLDER_COLORS = [
  "#8B7BFF", "#6C8CFF", "#52A9D8", "#42B7A5", "#68B86B",
  "#A5B83F", "#D4A63D", "#E58B43", "#E56A62", "#DE668C",
  "#C76CC4", "#986BD1", "#537A9E", "#547B78", "#77815A",
  "#9A7056", "#667085", "#526078", "#E7A8A0", "#A7A0E8"
] as const;

export const FOLDER_PATTERN_NAMES = [
  "مورب", "مورب معکوس", "خط افقی", "خط عمودی", "نقطه‌ای",
  "شبکه‌ای", "نقطه‌های درشت", "چهارخانه", "دایره‌ای", "لوزی",
  "خط‌چین", "موجی", "راه‌راه", "ضربدری", "دانه‌ای",
  "مربعی", "حلقه‌ای", "ستاره‌ای", "ابرمانند", "ساده"
] as const;

const PATTERNS: string[] = [
  "repeating-linear-gradient(135deg, transparent 0 7px, rgba(255,255,255,.25) 8px 9px)",
  "repeating-linear-gradient(45deg, transparent 0 7px, rgba(255,255,255,.25) 8px 9px)",
  "repeating-linear-gradient(0deg, transparent 0 9px, rgba(255,255,255,.23) 10px 11px)",
  "repeating-linear-gradient(90deg, transparent 0 9px, rgba(255,255,255,.23) 10px 11px)",
  "radial-gradient(rgba(255,255,255,.42) 1.4px, transparent 1.8px)",
  "linear-gradient(rgba(255,255,255,.19) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.19) 1px, transparent 1px)",
  "radial-gradient(rgba(255,255,255,.4) 2px, transparent 2.7px)",
  "linear-gradient(45deg, rgba(255,255,255,.2) 25%, transparent 25%, transparent 75%, rgba(255,255,255,.2) 75%)",
  "radial-gradient(circle at 25% 30%, rgba(255,255,255,.3) 2px, transparent 3px), radial-gradient(circle at 75% 70%, rgba(255,255,255,.3) 2px, transparent 3px)",
  "linear-gradient(45deg, transparent 45%, rgba(255,255,255,.25) 48%, rgba(255,255,255,.25) 52%, transparent 55%)",
  "repeating-linear-gradient(135deg, transparent 0 12px, rgba(255,255,255,.3) 13px 14px, transparent 15px 20px)",
  "repeating-radial-gradient(ellipse at 50% 100%, transparent 0 7px, rgba(255,255,255,.22) 8px 9px, transparent 10px 17px)",
  "repeating-linear-gradient(90deg, transparent 0 5px, rgba(255,255,255,.16) 6px 8px)",
  "repeating-linear-gradient(45deg, transparent 0 8px, rgba(255,255,255,.2) 9px 10px), repeating-linear-gradient(-45deg, transparent 0 8px, rgba(255,255,255,.2) 9px 10px)",
  "radial-gradient(circle, rgba(255,255,255,.26) 1px, transparent 2px), radial-gradient(circle, rgba(255,255,255,.16) 1px, transparent 2px)",
  "linear-gradient(45deg, rgba(255,255,255,.2) 25%, transparent 25%, transparent 75%, rgba(255,255,255,.2) 75%), linear-gradient(45deg, rgba(255,255,255,.2) 25%, transparent 25%, transparent 75%, rgba(255,255,255,.2) 75%)",
  "radial-gradient(circle, transparent 5px, rgba(255,255,255,.23) 6px, transparent 7px)",
  "radial-gradient(ellipse at center, rgba(255,255,255,.23) 1px, transparent 2px)",
  "radial-gradient(ellipse at 20% 20%, rgba(255,255,255,.24) 0 2px, transparent 3px), radial-gradient(ellipse at 70% 75%, rgba(255,255,255,.2) 0 3px, transparent 4px)",
  "none"
];

export function getFolderPattern(index: number, color: string) {
  return {
    backgroundColor: color,
    backgroundImage: PATTERNS[index] ?? PATTERNS[19],
    backgroundSize: index === 4 || index === 5 || index === 6 || index === 9 || index === 16 ? "16px 16px" : "22px 22px"
  };
}

export async function listDocumentFolders(): Promise<DocumentFolderRecord[]> {
  return inkoraDB.documentFolders.orderBy("createdAt").toArray();
}

export async function createDocumentFolder(input: { name: string; color: string; patternIndex: number }) {
  const name = input.name.trim().slice(0, 40);
  if (!name) throw new Error("نام پوشه را وارد کنید.");
  if (!FOLDER_COLORS.includes(input.color as typeof FOLDER_COLORS[number])) throw new Error("رنگ پوشه معتبر نیست.");
  if (!Number.isInteger(input.patternIndex) || input.patternIndex < 0 || input.patternIndex >= FOLDER_PATTERN_NAMES.length) throw new Error("طرح پوشه معتبر نیست.");
  const existing = (await listDocumentFolders()).some((folder) => folder.name.toLocaleLowerCase() === name.toLocaleLowerCase());
  if (existing) throw new Error("پوشه‌ای با این نام وجود دارد.");
  const now = Date.now();
  const folder: DocumentFolderRecord = { id: nanoid(), name, color: input.color, patternIndex: input.patternIndex, createdAt: now, updatedAt: now };
  await inkoraDB.documentFolders.add(folder);
  return folder;
}

export async function deleteDocumentFolder(folderId: string) {
  await inkoraDB.transaction("rw", inkoraDB.documentFolders, inkoraDB.documents, async () => {
    const docs = await inkoraDB.documents.where("folderId").equals(folderId).toArray();
    await Promise.all(docs.map((document) => inkoraDB.documents.update(document.id, { folderId: undefined, updatedAt: Date.now() })));
    await inkoraDB.documentFolders.delete(folderId);
  });
}

export async function updateDocumentTitle(documentId: string, title: string) {
  const cleanTitle = title.trim().slice(0, 120);
  if (!cleanTitle) throw new Error("نام سند را وارد کنید.");
  const document = await inkoraDB.documents.get(documentId);
  if (!document) throw new Error("سند پیدا نشد.");
  const extension = document.source?.fileName.match(/\.[^.]+$/)?.[0] ?? "";
  const source = document.source ? { ...document.source, fileName: `${cleanTitle}${extension}` } : undefined;
  await inkoraDB.transaction("rw", inkoraDB.documents, inkoraDB.media, async () => {
    await inkoraDB.documents.put({ ...document, title: cleanTitle, source, updatedAt: Date.now() });
    if (document.source) await inkoraDB.media.update(document.source.attachmentId, { fileName: `${cleanTitle}${extension}` });
  });
}

export async function moveDocumentToFolder(documentId: string, folderId?: string) {
  if (folderId && !(await inkoraDB.documentFolders.get(folderId))) throw new Error("پوشه انتخاب‌شده پیدا نشد.");
  await inkoraDB.documents.update(documentId, { folderId, updatedAt: Date.now() });
}
