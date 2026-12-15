import type {
  DocumentModel,
  DocumentPage
} from "../models/document.types";

import type {
  DocumentElement
} from "../models/element.types";

export type MergeResolution = "local" | "remote";

export interface DocumentMergeConflict {
  id: string;
  label: string;
  localDescription: string;
  remoteDescription: string;
}

export interface DocumentMergeSummary {
  elementsAdded: number;
  elementsUpdated: number;
  elementsDeleted: number;
  otherChanges: number;
}

export interface DocumentMergeResult {
  document: DocumentModel;
  conflicts: DocumentMergeConflict[];
  summary: DocumentMergeSummary;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function areMergeValuesEqual(
  first: unknown,
  second: unknown
): boolean {
  if (Object.is(first, second)) return true;
  if (Array.isArray(first) || Array.isArray(second)) {
    return (
      Array.isArray(first) &&
      Array.isArray(second) &&
      first.length === second.length &&
      first.every((value, index) => areMergeValuesEqual(value, second[index]))
    );
  }
  if (!isRecord(first) || !isRecord(second)) return false;

  const firstKeys = Object.keys(first)
    .filter((key) => first[key] !== undefined)
    .sort();
  const secondKeys = Object.keys(second)
    .filter((key) => second[key] !== undefined)
    .sort();

  return (
    firstKeys.length === secondKeys.length &&
    firstKeys.every(
      (key, index) =>
        key === secondKeys[index] &&
        areMergeValuesEqual(first[key], second[key])
    )
  );
}

function describeValue(value: unknown): string {
  if (value === undefined) return "حذف شده";
  if (typeof value === "string") {
    return value.length > 100 ? `${value.slice(0, 100)}…` : value;
  }
  if (isRecord(value)) {
    const type = typeof value.type === "string" ? value.type : "";
    const text = [
      value.title,
      value.text,
      value.content,
      value.label
    ].find((candidate) => typeof candidate === "string");
    if (typeof text === "string") {
      return `${type ? `${type}: ` : ""}${describeValue(text)}`;
    }
    return type || "تغییر داده";
  }
  return value === null ? "خالی" : String(value);
}

function normalizeAttachmentId(
  id: string,
  aliases: Record<string, string>
): string {
  return aliases[id] ?? id;
}

function remapDocumentAttachmentIds(
  document: DocumentModel,
  aliases: Record<string, string>
): DocumentModel {
  const remap = (id: string | undefined) =>
    id ? normalizeAttachmentId(id, aliases) : id;

  return {
    ...document,
    source: document.source
      ? {
          ...document.source,
          attachmentId: remap(document.source.attachmentId) ?? ""
        }
      : undefined,
    pages: document.pages.map((page) => ({
      ...page,
      background: {
        ...page.background,
        imageAttachmentId: remap(page.background.imageAttachmentId)
      },
      elements: page.elements.map((element) =>
        element.type === "media"
          ? {
              ...element,
              attachmentId: normalizeAttachmentId(
                element.attachmentId,
                aliases
              )
            }
          : element
      )
    })),
    collaboration: document.collaboration
      ? {
          lineageId: document.collaboration.lineageId,
          revisionId: document.collaboration.revisionId,
          baseRevisionId: document.collaboration.baseRevisionId
        }
      : undefined
  };
}

export function normalizeDocumentForMerge(
  document: DocumentModel
): DocumentModel {
  return remapDocumentAttachmentIds(
    document,
    document.collaboration?.attachmentAliases ?? {}
  );
}

function mergeValue<T>(
  id: string,
  label: string,
  base: T | undefined,
  local: T | undefined,
  remote: T | undefined,
  resolutions: Record<string, MergeResolution>,
  conflicts: DocumentMergeConflict[]
): T | undefined {
  if (areMergeValuesEqual(local, base)) return remote;
  if (areMergeValuesEqual(remote, base)) return local;
  if (areMergeValuesEqual(local, remote)) return local;

  conflicts.push({
    id,
    label,
    localDescription: describeValue(local),
    remoteDescription: describeValue(remote)
  });

  return resolutions[id] === "remote" ? remote : local;
}

function indexById<T extends { id: string }>(items: T[]): Map<string, T> {
  return new Map(items.map((item) => [item.id, item]));
}

function mergeElements(
  pageId: string,
  pageNumber: number,
  base: DocumentElement[],
  local: DocumentElement[],
  remote: DocumentElement[],
  resolutions: Record<string, MergeResolution>,
  conflicts: DocumentMergeConflict[]
): DocumentElement[] {
  const baseById = indexById(base);
  const localById = indexById(local);
  const remoteById = indexById(remote);
  const ids = new Set([
    ...baseById.keys(),
    ...localById.keys(),
    ...remoteById.keys()
  ]);
  const merged: DocumentElement[] = [];

  for (const elementId of ids) {
    const path = `element:${pageId}:${elementId}`;
    const element = mergeValue(
      path,
      `جزء ${elementId.slice(0, 6)} در صفحه ${pageNumber}`,
      baseById.get(elementId),
      localById.get(elementId),
      remoteById.get(elementId),
      resolutions,
      conflicts
    );
    if (element) merged.push(element);
  }

  return merged;
}

function mergePage(
  base: DocumentPage,
  local: DocumentPage,
  remote: DocumentPage,
  resolutions: Record<string, MergeResolution>,
  conflicts: DocumentMergeConflict[]
): DocumentPage {
  const pageId = local.id;
  const pageNumber = mergeValue(
    `page:${pageId}:pageNumber`,
    `شماره صفحه ${local.pageNumber}`,
    base.pageNumber,
    local.pageNumber,
    remote.pageNumber,
    resolutions,
    conflicts
  );
  const background = mergeValue(
    `page:${pageId}:background`,
    `پس‌زمینه صفحه ${local.pageNumber}`,
    base.background,
    local.background,
    remote.background,
    resolutions,
    conflicts
  );
  const scrollExtent = mergeValue(
    `page:${pageId}:scrollExtent`,
    `محدوده پیمایش صفحه ${local.pageNumber}`,
    base.scrollExtent,
    local.scrollExtent,
    remote.scrollExtent,
    resolutions,
    conflicts
  );
  const pdfPageIndex = mergeValue(
    `page:${pageId}:pdfPageIndex`,
    `شماره PDF صفحه ${local.pageNumber}`,
    base.pdfPageIndex,
    local.pdfPageIndex,
    remote.pdfPageIndex,
    resolutions,
    conflicts
  );

  return {
    id: pageId,
    pageNumber: pageNumber ?? local.pageNumber,
    background: background ?? local.background,
    scrollExtent,
    pdfPageIndex,
    elements: mergeElements(
      pageId,
      local.pageNumber,
      base.elements,
      local.elements,
      remote.elements,
      resolutions,
      conflicts
    )
  };
}

function mergePages(
  base: DocumentPage[],
  local: DocumentPage[],
  remote: DocumentPage[],
  resolutions: Record<string, MergeResolution>,
  conflicts: DocumentMergeConflict[]
): DocumentPage[] {
  const baseById = indexById(base);
  const localById = indexById(local);
  const remoteById = indexById(remote);
  const ids = new Set([
    ...baseById.keys(),
    ...localById.keys(),
    ...remoteById.keys()
  ]);
  const merged: DocumentPage[] = [];

  for (const pageId of ids) {
    const basePage = baseById.get(pageId);
    const localPage = localById.get(pageId);
    const remotePage = remoteById.get(pageId);

    if (basePage && localPage && remotePage) {
      merged.push(
        mergePage(
          basePage,
          localPage,
          remotePage,
          resolutions,
          conflicts
        )
      );
      continue;
    }

    const page = mergeValue(
      `page:${pageId}`,
      `صفحه ${pageId}`,
      basePage,
      localPage,
      remotePage,
      resolutions,
      conflicts
    );
    if (page) merged.push(page);
  }

  return merged.sort(
    (first, second) =>
      first.pageNumber - second.pageNumber ||
      first.id.localeCompare(second.id)
  );
}

function getElementMap(
  pages: DocumentPage[]
): Map<string, DocumentElement> {
  return new Map(
    pages.flatMap((page) =>
      page.elements.map((element) => [element.id, element] as const)
    )
  );
}

export function mergeDocuments(
  base: DocumentModel,
  local: DocumentModel,
  remote: DocumentModel,
  resolutions: Record<string, MergeResolution> = {}
): DocumentMergeResult {
  if (
    !base.collaboration ||
    !remote.collaboration ||
    base.collaboration.lineageId !== remote.collaboration.lineageId ||
    base.collaboration.revisionId !== remote.collaboration.baseRevisionId
  ) {
    throw new Error("نسخهٔ پایهٔ فایل با این به‌روزرسانی مطابقت ندارد.");
  }

  const conflicts: DocumentMergeConflict[] = [];
  const title = mergeValue(
    "document:title",
    "عنوان یادداشت",
    base.title,
    local.title,
    remote.title,
    resolutions,
    conflicts
  );
  const source = mergeValue(
    "document:source",
    "فایل منبع",
    base.source,
    local.source,
    remote.source,
    resolutions,
    conflicts
  );
  const appearance = mergeValue(
    "document:appearance",
    "ظاهر یادداشت",
    base.appearance,
    local.appearance,
    remote.appearance,
    resolutions,
    conflicts
  );
  const pages = mergePages(
    base.pages,
    local.pages,
    remote.pages,
    resolutions,
    conflicts
  );
  const document: DocumentModel = {
    ...local,
    title: title ?? local.title,
    source,
    appearance,
    pages,
    updatedAt: Date.now()
  };

  const localElements = getElementMap(local.pages);
  const mergedElements = getElementMap(pages);
  let elementsAdded = 0;
  let elementsUpdated = 0;
  let elementsDeleted = 0;

  for (const [id, element] of mergedElements) {
    const localElement = localElements.get(id);
    if (!localElement) elementsAdded += 1;
    else if (!areMergeValuesEqual(localElement, element)) elementsUpdated += 1;
  }
  for (const id of localElements.keys()) {
    if (!mergedElements.has(id)) elementsDeleted += 1;
  }

  let otherChanges = 0;
  if (
    !areMergeValuesEqual(local.title, document.title) ||
    !areMergeValuesEqual(local.source, document.source) ||
    !areMergeValuesEqual(local.appearance, document.appearance)
  ) {
    otherChanges += 1;
  }
  const localPages = indexById(local.pages);
  const mergedPages = indexById(pages);
  for (const pageId of new Set([
    ...localPages.keys(),
    ...mergedPages.keys()
  ])) {
    const localPage = localPages.get(pageId);
    const mergedPage = mergedPages.get(pageId);
    if (
      !localPage ||
      !mergedPage ||
      localPage.pageNumber !== mergedPage.pageNumber ||
      !areMergeValuesEqual(localPage.background, mergedPage.background) ||
      !areMergeValuesEqual(localPage.scrollExtent, mergedPage.scrollExtent) ||
      localPage.pdfPageIndex !== mergedPage.pdfPageIndex
    ) {
      otherChanges += 1;
    }
  }

  return {
    document,
    conflicts,
    summary: {
      elementsAdded,
      elementsUpdated,
      elementsDeleted,
      otherChanges
    }
  };
}
