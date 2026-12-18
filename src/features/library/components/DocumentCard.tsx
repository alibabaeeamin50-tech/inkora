import {
  FileText,
  Image as ImageIcon,
  Video,
  AudioLines,
  Presentation as PresentationIcon,
  Trash2,
  ChevronLeft,
  Pencil
} from "lucide-react";

import type { CSSProperties } from "react";

import type {
  DocumentFolderRecord,
  DocumentModel
} from "../../documents/models/document.types";

import {
  DEFAULT_NOTE_APPEARANCE
} from "../../notes/models/noteAppearance.types";

import {
  NoteCoverPreview
} from "../../notes/components/NoteCoverPreview";
import { getFolderPattern } from "../services/libraryFolderService";

import styles from "./DocumentCard.module.css";

interface DocumentCardProps {
  document: DocumentModel;

  onOpen: () => void;

  onDelete: () => void;

  folder?: DocumentFolderRecord;
  folders: DocumentFolderRecord[];
  onRename: () => void;
  onMoveToFolder: (folderId?: string) => void;
}

export function DocumentCard({
  document,
  onOpen,
  onDelete,
  folder,
  folders,
  onRename,
  onMoveToFolder
}: DocumentCardProps) {
  const mime = document.source?.mimeType ?? "";

  const isPdf = document.kind === "pdf";
  const isPptx = document.kind === "pptx";
  const isImage = mime.startsWith("image/");
  const isVideo = mime.startsWith("video/");
  const isAudio = mime.startsWith("audio/");

  const isMedia =
    document.kind === "note" &&
    Boolean(document.source);

  const isCustomNote =
    document.kind === "note" &&
    !document.source;

  const Icon = isPptx
    ? PresentationIcon
    : isPdf
      ? FileText
      : isImage
      ? ImageIcon
      : isVideo
        ? Video
        : AudioLines;

  const typeLabel = isPptx
    ? "پاورپوینت"
    : isPdf
      ? "سند PDF"
      : isImage
      ? "تصویر"
      : isVideo
        ? "ویدئو"
        : isAudio
          ? "فایل صوتی"
          : "یادداشت";

  const tone = isPptx
    ? "pptx"
    : isPdf
      ? "pdf"
      : isImage
      ? "image"
      : isVideo
        ? "video"
        : "audio";

  const updatedDate = new Intl.DateTimeFormat(
    "fa-IR",
    {
      year: "numeric",
      month: "short",
      day: "numeric"
    }
  ).format(new Date(document.updatedAt));

  return (
    <article
      className={styles.card}
      style={{
        "--document-accent":
          document.appearance?.accentColor ??
          "var(--brand)"
      } as CSSProperties}
    >
      <button
        type="button"
        className={styles.openArea}
        onClick={onOpen}
      >
        {isCustomNote ? (
          <NoteCoverPreview
            appearance={
              document.appearance ??
              DEFAULT_NOTE_APPEARANCE
            }
          />
        ) : (
          <div className={`${styles.preview} ${styles[tone]}`}>
            <div className={styles.previewIcon}>
              <Icon size={34} strokeWidth={1.5} />
            </div>

            <span className={styles.typeBadge}>
              {typeLabel}
            </span>

            <span className={styles.pageBadge}>
              {document.kind === "pdf" || document.kind === "pptx"
                ? `${document.pages.length} صفحه`
                : "فایل رسانه‌ای"}
            </span>
          </div>
        )}

        <div className={styles.information}>
          <div className={styles.documentName}>
            <strong title={document.title}>
              {document.title}
            </strong>

            <ChevronLeft size={16} />
          </div>

          {isCustomNote && (
            <span className={styles.noteAppearance}>
              <span
                className={styles.noteColor}
                style={{
                  background:
                    document.appearance?.accentColor ??
                    "var(--brand)"
                }}
              />

              {document.appearance
                ? "قالب اختصاصی"
                : "قالب پیش‌فرض"}
            </span>
          )}

          {folder && <span className={styles.folderChip} style={{ ...getFolderPattern(folder.patternIndex, folder.color), color: "#fff", borderColor: `${folder.color}88` }}>{folder.name}</span>}

          <span className={styles.date}>
            {updatedDate}
          </span>
        </div>
      </button>

      <div className={styles.footer}>
        <span>
          {isMedia
            ? typeLabel
            : document.kind === "pdf" || document.kind === "pptx"
              ? typeLabel
              : "یادداشت"}
        </span>

        <button type="button" className={styles.renameButton} onClick={onRename} aria-label="تغییر نام سند" title="تغییر نام"><Pencil size={15} /></button>

        {folders.length > 0 && <select className={styles.folderSelect} aria-label="انتقال به پوشه" title="قرار دادن در پوشه" value={document.folderId ?? ""} onChange={(event) => onMoveToFolder(event.target.value || undefined)}><option value="">بدون پوشه</option>{folders.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select>}

        <button
          type="button"
          className={styles.deleteButton}
          onClick={onDelete}
          aria-label="حذف سند"
          title="حذف سند"
        >
          <Trash2 size={16} />
        </button>
      </div>
    </article>
  );
}
