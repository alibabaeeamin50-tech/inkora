import {
  FileText,
  Image as ImageIcon,
  Video,
  AudioLines,
  Trash2,
  ChevronLeft
} from "lucide-react";

import type { CSSProperties } from "react";

import type {
  DocumentModel
} from "../../documents/models/document.types";

import {
  DEFAULT_NOTE_APPEARANCE
} from "../../notes/models/noteAppearance.types";

import {
  NoteCoverPreview
} from "../../notes/components/NoteCoverPreview";

import styles from "./DocumentCard.module.css";

interface DocumentCardProps {
  document: DocumentModel;

  onOpen: () => void;

  onDelete: () => void;
}

export function DocumentCard({
  document,
  onOpen,
  onDelete
}: DocumentCardProps) {
  const mime = document.source?.mimeType ?? "";

  const isPdf = document.kind === "pdf";
  const isImage = mime.startsWith("image/");
  const isVideo = mime.startsWith("video/");
  const isAudio = mime.startsWith("audio/");

  const isMedia =
    document.kind === "note" &&
    Boolean(document.source);

  const isCustomNote =
    document.kind === "note" &&
    !document.source;

  const Icon = isPdf
    ? FileText
    : isImage
      ? ImageIcon
      : isVideo
        ? Video
        : AudioLines;

  const typeLabel = isPdf
    ? "سند PDF"
    : isImage
      ? "تصویر"
      : isVideo
        ? "ویدئو"
        : isAudio
          ? "فایل صوتی"
          : "یادداشت";

  const tone = isPdf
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
              {document.kind === "pdf"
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

          <span className={styles.date}>
            {updatedDate}
          </span>
        </div>
      </button>

      <div className={styles.footer}>
        <span>
          {isMedia ? typeLabel : document.kind === "pdf" ? typeLabel : "یادداشت"}
        </span>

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