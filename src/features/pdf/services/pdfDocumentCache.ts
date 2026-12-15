import {
  GlobalWorkerOptions,
  getDocument
} from "pdfjs-dist";

import type {
  PDFDocumentProxy
} from "pdfjs-dist";

import pdfWorkerUrl from
  "pdfjs-dist/build/pdf.worker.min.mjs?url";

import { inkoraDB } from
  "../../storage/db/inkora.db";

GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

type LoadingTask = ReturnType<typeof getDocument>;

interface CachedPdf {
  task?: LoadingTask;
  promise: Promise<PDFDocumentProxy>;
}

const pdfCache = new Map<string, CachedPdf>();

function getCacheKey(
  documentId: string,
  attachmentId: string
): string {
  return `${documentId}::${attachmentId}`;
}

export async function getCachedPdfDocument(
  documentId: string,
  attachmentId: string
): Promise<PDFDocumentProxy> {
  const key = getCacheKey(
    documentId,
    attachmentId
  );

  const existing = pdfCache.get(key);

  if (existing) {
    return existing.promise;
  }

  // Register the pending entry immediately.
  // Concurrent page requests will reuse this promise.
  const entry: CachedPdf = {
    promise: Promise.resolve(
      null as unknown as PDFDocumentProxy
    )
  };

  const loadingPromise = (async () => {
    const media = await inkoraDB.media.get(
      attachmentId
    );

    if (!media) {
      throw new Error(
        "فایل اصلی PDF در حافظه دستگاه پیدا نشد."
      );
    }

    const buffer = await media.blob.arrayBuffer();

    const task = getDocument({
  data: new Uint8Array(buffer),

  // Diagnostic test: use PDF.js built-in
  // glyph renderer instead of browser FontFace.
  disableFontFace: true
});

    entry.task = task;

    return task.promise;
  })();

  entry.promise = loadingPromise;

  pdfCache.set(key, entry);

  try {
    return await loadingPromise;
  } catch (error) {
    if (pdfCache.get(key) === entry) {
      pdfCache.delete(key);
    }

    try {
      await entry.task?.destroy();
    } catch {
      // The loading task may already be terminated.
    }

    throw error;
  }
}

export async function clearPdfCache(
  documentId: string,
  attachmentId?: string
): Promise<void> {
  const entries = Array.from(
    pdfCache.entries()
  ).filter(([key]) =>
    attachmentId
      ? key === getCacheKey(documentId, attachmentId)
      : key.startsWith(`${documentId}::`)
  );

  for (const [key, entry] of entries) {
    if (pdfCache.get(key) === entry) {
      pdfCache.delete(key);
    }

    try {
      await entry.promise;
    } catch {
      // Loading may have failed.
    }

    try {
      await entry.task?.destroy();
    } catch {
      // The worker may already be terminated.
    }
  }
}