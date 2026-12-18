import JSZip from "jszip";
import { nanoid } from "nanoid";

import type { DocumentModel } from "../../documents/models/document.types";
import type { MediaElement } from "../../documents/models/element.types";
import { inkoraDB } from "../../storage/db/inkora.db";
import type { MediaBlobRecord } from "../../storage/models/storage.types";

const AUDIO_MIME_TYPES: Record<string, string> = {
  aac: "audio/aac",
  amr: "audio/amr",
  m4a: "audio/mp4",
  mid: "audio/midi",
  midi: "audio/midi",
  mp3: "audio/mpeg",
  mp4: "audio/mp4",
  oga: "audio/ogg",
  ogg: "audio/ogg",
  opus: "audio/ogg",
  wav: "audio/wav",
  wma: "audio/x-ms-wma"
};

const APP_PAGE_WIDTH = 794;

export interface PptxAudioTrack {
  slideIndex: number;
  fileName: string;
  mimeType: string;
  blob: Blob;
  position: { x: number; y: number };
}

export interface ImportedPptxAudio {
  slideIndex: number;
  element: MediaElement;
  attachment: MediaBlobRecord;
}

interface Relationship {
  id: string;
  type: string;
  target: string;
}

function readAttribute(tag: string, name: string): string | undefined {
  const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return tag.match(new RegExp(`(?:^|\\s)${escapedName}=["']([^"']*)["']`))?.[1];
}

function readRelationships(xml: string): Relationship[] {
  return [...xml.matchAll(/<Relationship\b[^>]*\/?>/g)].flatMap(([tag]) => {
    const id = readAttribute(tag, "Id");
    const type = readAttribute(tag, "Type");
    const target = readAttribute(tag, "Target");
    return id && type && target ? [{ id, type, target }] : [];
  });
}

function resolveZipPath(baseFile: string, target: string): string {
  const parts = target.startsWith("/")
    ? []
    : baseFile.split("/").slice(0, -1);
  for (const part of target.split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") parts.pop();
    else parts.push(part);
  }
  return parts.join("/");
}

function relationshipFilePath(sourcePath: string): string {
  const slash = sourcePath.lastIndexOf("/");
  return `${sourcePath.slice(0, slash)}/_rels/${sourcePath.slice(slash + 1)}.rels`;
}

function readShapePosition(xml: string, relationshipId: string, slideWidth: number, slideHeight: number) {
  const escapedId = relationshipId.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const reference = new RegExp(`\\br:(?:embed|link|id)=["']${escapedId}["']`);
  const shapes = [
    ...xml.matchAll(/<p:sp\b[\s\S]*?<\/p:sp>/g),
    ...xml.matchAll(/<p:pic\b[\s\S]*?<\/p:pic>/g)
  ].map(([shape]) => shape);
  const shape = shapes.find((candidate) => reference.test(candidate));
  const off = shape?.match(/<a:off\b[^>]*\/?>/);
  const ext = shape?.match(/<a:ext\b[^>]*\/?>/);
  const x = off ? Number(readAttribute(off[0], "x")) : Number.NaN;
  const y = off ? Number(readAttribute(off[0], "y")) : Number.NaN;
  const cx = ext ? Number(readAttribute(ext[0], "cx")) : Number.NaN;
  const cy = ext ? Number(readAttribute(ext[0], "cy")) : Number.NaN;
  if (![x, y, cx, cy, slideWidth, slideHeight].every(Number.isFinite) || slideWidth <= 0 || slideHeight <= 0) {
    return { x: 24, y: 40 };
  }
  const pageHeight = APP_PAGE_WIDTH * slideHeight / slideWidth;
  const cardWidth = 340;
  const cardHeight = 112;
  return {
    x: Math.max(8, Math.min(APP_PAGE_WIDTH - cardWidth - 8, x / slideWidth * APP_PAGE_WIDTH)),
    y: Math.max(8, Math.min(pageHeight - cardHeight - 8, y / slideHeight * pageHeight))
  };
}

function audioMimeType(path: string): string | undefined {
  const extension = path.split(".").pop()?.toLowerCase();
  return extension ? AUDIO_MIME_TYPES[extension] : undefined;
}

export function createPptxAudioElements(
  documentId: string,
  tracks: PptxAudioTrack[],
  createdAt = Date.now()
): ImportedPptxAudio[] {
  return tracks.map((track) => {
    const attachmentId = nanoid();
    return {
      slideIndex: track.slideIndex,
      attachment: {
        id: attachmentId,
        documentId,
        mimeType: track.mimeType,
        fileName: track.fileName,
        blob: track.blob,
        createdAt
      },
      element: {
        id: nanoid(),
        type: "media",
        mediaType: "audio",
        attachmentId,
        title: track.fileName,
        embeddedPptxAudio: true,
        position: track.position,
        size: { width: 340, height: 112 },
        rotation: 0,
        zIndex: 1
      }
    };
  });
}

const pendingImports = new Map<string, Promise<ImportedPptxAudio[]>>();

export function ensurePptxAudioImported(
  documentId: string,
  sourceAttachmentId: string
): Promise<ImportedPptxAudio[]> {
  const pending = pendingImports.get(documentId);
  if (pending) return pending;

  const task = (async () => {
    const document = await inkoraDB.documents.get(documentId);
    if (!document || document.kind !== "pptx" || document.pptxAudioImported ||
      document.pages.some((page) => page.elements.some((element) =>
        element.type === "media" && element.mediaType === "audio" && element.embeddedPptxAudio
      ))) return [];
    const source = await inkoraDB.media.get(sourceAttachmentId);
    if (!source || source.documentId !== documentId) {
      throw new Error("فایل اصلی پاورپوینت در حافظه دستگاه پیدا نشد.");
    }

    const imported = createPptxAudioElements(
      documentId,
      await extractPptxAudioTracks(source.blob)
    );
    const pages = document.pages.map((page, slideIndex) => {
      const elements = imported
        .filter((track) => track.slideIndex === slideIndex)
        .map((track) => track.element);
      return elements.length ? { ...page, elements: [...page.elements, ...elements] } : page;
    });
    const updatedDocument: DocumentModel = {
      ...document,
      pages,
      pptxAudioImported: true,
      updatedAt: Date.now()
    };

    await inkoraDB.transaction("rw", inkoraDB.documents, inkoraDB.media, async () => {
      if (imported.length) {
        await inkoraDB.media.bulkAdd(imported.map((track) => track.attachment));
      }
      await inkoraDB.documents.put(updatedDocument);
    });
    return imported;
  })();
  const trackedTask = task.finally(() => {
    if (pendingImports.get(documentId) === trackedTask) pendingImports.delete(documentId);
  });
  pendingImports.set(documentId, trackedTask);
  return trackedTask;
}

export async function extractPptxAudioTracks(file: Blob): Promise<PptxAudioTrack[]> {
  const archive = await JSZip.loadAsync(await file.arrayBuffer());
  const presentationFile = archive.file("ppt/presentation.xml");
  const presentationRelsFile = archive.file("ppt/_rels/presentation.xml.rels");
  if (!presentationFile || !presentationRelsFile) return [];

  const [presentationXml, presentationRelsXml] = await Promise.all([
    presentationFile.async("text"),
    presentationRelsFile.async("text")
  ]);
  const slideOrder = [...presentationXml.matchAll(/<p:sldId\b[^>]*\br:id=["']([^"']+)["'][^>]*\/?>/g)]
    .map(([, id]) => id);
  const presentationRelations = readRelationships(presentationRelsXml);
  const slidesById = new Map(
    presentationRelations
      .filter((relation) => relation.type.endsWith("/slide"))
      .map((relation) => [relation.id, resolveZipPath("ppt/presentation.xml", relation.target)])
  );
  const slideSizeTag = presentationXml.match(/<p:sldSz\b[^>]*\/?>/)?.[0] ?? "";
  const slideWidth = Number(readAttribute(slideSizeTag, "cx"));
  const slideHeight = Number(readAttribute(slideSizeTag, "cy"));
  const tracks: PptxAudioTrack[] = [];

  for (const [slideIndex, slideId] of slideOrder.entries()) {
    const slidePath = slidesById.get(slideId);
    if (!slidePath) continue;
    const slideFile = archive.file(slidePath);
    const relsFile = archive.file(relationshipFilePath(slidePath));
    if (!slideFile || !relsFile) continue;

    const [slideXml, relsXml] = await Promise.all([
      slideFile.async("text"),
      relsFile.async("text")
    ]);
    for (const relationship of readRelationships(relsXml)) {
      if (!relationship.type.endsWith("/audio") && !relationship.type.endsWith("/media")) continue;
      const targetPath = resolveZipPath(slidePath, relationship.target);
      const mimeType = audioMimeType(targetPath);
      const audioFile = archive.file(targetPath);
      if (!mimeType || !audioFile) continue;

      tracks.push({
        slideIndex,
        fileName: targetPath.split("/").pop() ?? `audio-${slideIndex + 1}`,
        mimeType,
        blob: await audioFile.async("blob").then((blob) => new Blob([blob], { type: mimeType })),
        position: readShapePosition(slideXml, relationship.id, slideWidth, slideHeight)
      });
    }
  }

  return tracks;
}
