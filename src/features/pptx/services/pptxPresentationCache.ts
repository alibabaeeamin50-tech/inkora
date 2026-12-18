import { Presentation } from "pptx-wasm";
import pptxWasmUrl from "pptx-wasm/wasm?url";

import { inkoraDB } from "../../storage/db/inkora.db";

interface CachedPresentation {
  promise: Promise<Presentation>;
  references: number;
  releaseTimer?: ReturnType<typeof setTimeout>;
}

const presentations = new Map<string, CachedPresentation>();
const RELEASE_DELAY_MS = 30_000;

function getCacheKey(documentId: string, attachmentId: string): string {
  return `${documentId}::${attachmentId}`;
}

function createCachedPresentation(
  documentId: string,
  attachmentId: string
): CachedPresentation {
  const promise = (async () => {
    const attachment = await inkoraDB.media.get(attachmentId);
    if (!attachment || attachment.documentId !== documentId) {
      throw new Error("فایل اصلی پاورپوینت در حافظه دستگاه پیدا نشد.");
    }

    return Presentation.open(attachment.blob, { wasm: pptxWasmUrl });
  })();
  return { promise, references: 0 };
}

function getOrCreate(
  documentId: string,
  attachmentId: string
): CachedPresentation {
  const key = getCacheKey(documentId, attachmentId);
  const existing = presentations.get(key);
  if (existing) return existing;

  const cached = createCachedPresentation(documentId, attachmentId);
  presentations.set(key, cached);
  void cached.promise.catch(() => {
    if (presentations.get(key) === cached) {
      presentations.delete(key);
    }
  });
  return cached;
}

export function retainPptxPresentation(
  documentId: string,
  attachmentId: string
): Promise<Presentation> {
  const cached = getOrCreate(documentId, attachmentId);
  if (cached.releaseTimer) {
    clearTimeout(cached.releaseTimer);
    cached.releaseTimer = undefined;
  }
  cached.references += 1;
  return cached.promise;
}

export function releasePptxPresentation(
  documentId: string,
  attachmentId: string
): void {
  const key = getCacheKey(documentId, attachmentId);
  const cached = presentations.get(key);
  if (!cached) return;

  cached.references = Math.max(0, cached.references - 1);
  if (cached.references > 0 || cached.releaseTimer) return;

  cached.releaseTimer = setTimeout(() => {
    if (
      presentations.get(key) !== cached ||
      cached.references > 0
    ) {
      return;
    }
    presentations.delete(key);
    void cached.promise
      .then((presentation) => presentation.destroy())
      .catch((error: unknown) => {
        console.error("Could not release PowerPoint presentation:", error);
      });
  }, RELEASE_DELAY_MS);
}
