import { nanoid } from "nanoid";

import {
  getDocument,
  GlobalWorkerOptions
} from "pdfjs-dist";

import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { Presentation } from "pptx-wasm";
import pptxWasmUrl from "pptx-wasm/wasm?url";
import {
  createPptxAudioElements,
  extractPptxAudioTracks
} from "../../pptx/services/pptxAudioImport";

import type {
  DocumentModel,
  DocumentPage
} from "../../documents/models/document.types";

import type {
  MediaElement
} from "../../documents/models/element.types";

import type {
  MediaBlobRecord
} from "../../storage/models/storage.types";

import { inkoraDB } from "../../storage/db/inkora.db";

import { detectImportedFile } from "./fileType";

GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const MAX_IMPORT_SIZE = 500 * 1024 * 1024;

function getCleanTitle(fileName: string): string {
  return fileName.replace(/\.[^.]+$/, "");
}

function createPdfPages(
  pageCount: number
): DocumentPage[] {
  return Array.from(
    { length: pageCount },
    (_, index) => ({
      id: nanoid(),

      pageNumber: index + 1,

      pdfPageIndex: index,

      background: {
        type: "plain" as const,
        color: "#FFFFFF"
      },

      elements: []
    })
  );
}

function createPptxPages(slideCount: number): DocumentPage[] {
  return Array.from({ length: slideCount }, (_, index) => ({
    id: nanoid(),
    pageNumber: index + 1,
    pptxSlideIndex: index,
    background: {
      type: "plain" as const,
      color: "#FFFFFF"
    },
    elements: []
  }));
}

function createMediaElement(
  mediaType: MediaElement["mediaType"],
  attachmentId: string,
  title: string
): MediaElement {
  const size =
    mediaType === "audio"
      ? { width: 550, height: 110 }
      : mediaType === "video"
        ? { width: 550, height: 340 }
        : { width: 550, height: 380 };

  return {
    id: nanoid(),

    type: "media",

    mediaType,

    attachmentId,

    title,

    position: {
      x: 100,
      y: 120
    },

    size,

    rotation: 0,

    zIndex: 1
  };
}

export async function importLocalFile(
  file: File
): Promise<DocumentModel> {
  const fileInfo = detectImportedFile(file);

  if (!fileInfo) {
    throw new Error(
      "این فرمت هنوز پشتیبانی نمی‌شود. PDF، تصویر، صوت یا ویدئو انتخاب کن."
    );
  }

  if (file.size > MAX_IMPORT_SIZE) {
    throw new Error(
      "حجم فایل بیشتر از محدودیت فعلی واردکردن فایل است."
    );
  }

  const documentId = nanoid();
  const attachmentId = nanoid();
  const additionalMediaRecords: MediaBlobRecord[] = [];

  const now = Date.now();

  let document: DocumentModel;

  const mediaRecord: MediaBlobRecord = {
    id: attachmentId,

    documentId,

    mimeType: fileInfo.mimeType,

    fileName: file.name,

    blob: file,

    createdAt: now
  };

  const title = getCleanTitle(file.name);

  if (fileInfo.kind === "pdf") {
  let pageCount: number;

  const loadingTask = getDocument({
    data: new Uint8Array(
      await file.arrayBuffer()
    )
  });

  try {
    const pdf = await loadingTask.promise;

    pageCount = pdf.numPages;

  } catch {
    await loadingTask.destroy().catch(() => undefined);

    throw new Error(
      "بازکردن PDF ناموفق بود. ممکن است فایل خراب یا رمزگذاری شده باشد."
    );
  }

  // Release PDF worker after reading page count
  await loadingTask.destroy();

  document = {
    id: documentId,
    kind: "pdf",
    title,
    schemaVersion: 1,
    createdAt: now,
    updatedAt: now,

    source: {
      attachmentId,
      fileName: file.name,
      mimeType: fileInfo.mimeType,
      pageCount
    },

    pages: createPdfPages(pageCount)
  };
} else if (fileInfo.kind === "pptx") {
  let slideCount: number;
  let presentation: Presentation | undefined;
  let audioTracks: Awaited<ReturnType<typeof extractPptxAudioTracks>> = [];

  try {
    presentation = await Presentation.open(file, {
      wasm: pptxWasmUrl
    });
    slideCount = presentation.slideCount;
    audioTracks = await extractPptxAudioTracks(file);
  } catch (error) {
    console.error("Open PowerPoint file error:", error);
    throw new Error(
      "بازکردن پاورپوینت ناموفق بود. ممکن است فایل خراب یا با این نسخه سازگار نباشد."
    );
  } finally {
    presentation?.destroy();
  }

  if (slideCount < 1) {
    throw new Error("این فایل پاورپوینت هیچ اسلایدی ندارد.");
  }

  document = {
    id: documentId,
    kind: "pptx",
    title,
    schemaVersion: 1,
    createdAt: now,
    updatedAt: now,
    source: {
      attachmentId,
      fileName: file.name,
      mimeType: fileInfo.mimeType,
      pageCount: slideCount
    },
    pages: createPptxPages(slideCount),
    pptxAudioImported: true
  };
  for (const track of createPptxAudioElements(documentId, audioTracks, now)) {
    additionalMediaRecords.push(track.attachment);
    const page = document.pages[track.slideIndex];
    if (!page) continue;
    page.elements.push(track.element);
  }
} else {
    const mediaType: MediaElement["mediaType"] =
      fileInfo.kind;

    const mediaElement = createMediaElement(
      mediaType,
      attachmentId,
      file.name
    );

    document = {
      id: documentId,

      kind: "note",

      title,

      schemaVersion: 1,

      createdAt: now,

      updatedAt: now,

      source: {
        attachmentId,
        fileName: file.name,
        mimeType: fileInfo.mimeType,
        pageCount: 1
      },

      pages: [
        {
          id: nanoid(),

          pageNumber: 1,

          background: {
            type: "plain",
            color: "#FFFFFF"
          },

          elements: [mediaElement]
        }
      ]
    };
  }

  await inkoraDB.transaction(
    "rw",
    inkoraDB.documents,
    inkoraDB.media,
    async () => {
      await inkoraDB.media.add(mediaRecord);
      if (additionalMediaRecords.length) {
        await inkoraDB.media.bulkAdd(additionalMediaRecords);
      }

      await inkoraDB.documents.add(document);
    }
  );

  return document;
}