export type ImportedFileKind =
  | "pdf"
  | "pptx"
  | "image"
  | "video"
  | "audio";

export interface ImportedFileInfo {
  kind: ImportedFileKind;
  mimeType: string;
}

const MIME_BY_EXTENSION: Record<string, string> = {
  pdf: "application/pdf",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",

  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  svg: "image/svg+xml",

  mp4: "video/mp4",
  webm: "video/webm",
  mov: "video/quicktime",

  mp3: "audio/mpeg",
  wav: "audio/wav",
  m4a: "audio/mp4",
  ogg: "audio/ogg"
};

export function detectImportedFile(
  file: File
): ImportedFileInfo | null {
  const extension = file.name
    .split(".")
    .pop()
    ?.toLowerCase() ?? "";

  const mimeType =
    file.type?.toLowerCase() ||
    MIME_BY_EXTENSION[extension] ||
    "";

  if (
    mimeType === "application/pdf" ||
    extension === "pdf"
  ) {
    return {
      kind: "pdf",
      mimeType: "application/pdf"
    };
  }

  if (
    mimeType === "application/vnd.openxmlformats-officedocument.presentationml.presentation" ||
    extension === "pptx"
  ) {
    return {
      kind: "pptx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.presentationml.presentation"
    };
  }

  if (mimeType.startsWith("image/")) {
    return {
      kind: "image",
      mimeType
    };
  }

  if (mimeType.startsWith("video/")) {
    return {
      kind: "video",
      mimeType
    };
  }

  if (mimeType.startsWith("audio/")) {
    return {
      kind: "audio",
      mimeType
    };
  }

  const fallbackMime = MIME_BY_EXTENSION[extension];

  if (fallbackMime) {
    if (fallbackMime.startsWith("image/")) {
      return { kind: "image", mimeType: fallbackMime };
    }

    if (fallbackMime.startsWith("video/")) {
      return { kind: "video", mimeType: fallbackMime };
    }

    if (fallbackMime.startsWith("audio/")) {
      return { kind: "audio", mimeType: fallbackMime };
    }
  }

  return null;
}