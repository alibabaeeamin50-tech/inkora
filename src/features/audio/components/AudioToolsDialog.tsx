
import {
  useRef,
  useState,
  type ChangeEvent
} from "react";

import {
  AudioLines,
  FolderOpen,
  X,
  CircleAlert
} from "lucide-react";

import type {
  DocumentPage
} from "../../documents/models/document.types";

import {
  createRecordingFileName,
  validateAudioFile
} from "../services/audioFileUtils";

import {
  AudioRecorderPanel
} from "./AudioRecorderPanel";

import styles from "./AudioToolsDialog.module.css";

interface AudioToolsDialogProps {
  open: boolean;

  onOpen: () => void;
  onClose: () => void;

  pages: Pick<
    DocumentPage,
    "id" | "pageNumber"
  >[];

  onAddAudio: (
    file: File,
    pageId: string,
    durationMs?: number
  ) => Promise<void>;
}

export function AudioToolsDialog({
  open,
  onOpen,
  onClose,
  pages,
  onAddAudio
}: AudioToolsDialogProps) {
  const fileInputRef =
    useRef<HTMLInputElement>(null);

  const [pageId, setPageId] =
    useState(pages[0]?.id ?? "");

  const [busy, setBusy] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const handleImportFile = async (
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];

    event.target.value = "";

    if (!file || !pageId || busy) return;

    const validationError =
      validateAudioFile(file);

    if (validationError) {
      setError(validationError);
      return;
    }

    setBusy(true);
    setError(null);

    try {
      await onAddAudio(file, pageId);
      onClose();
    } catch (importError) {
      setError(
        importError instanceof Error
          ? importError.message
          : "افزودن فایل صوتی ناموفق بود."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSaveRecording = async (
    blob: Blob,
    durationMs: number
  ) => {
    if (!pageId) {
      throw new Error(
        "ابتدا صفحه مقصد را انتخاب کن."
      );
    }

    const fileName = createRecordingFileName(
      blob.type
    );

    const file = new File(
      [blob],
      fileName,
      {
        type: blob.type || "audio/webm"
      }
    );

    await onAddAudio(
      file,
      pageId,
      durationMs
    );

    onClose();
  };

  return (
    <aside
      className={`${styles.dialog} ${
        open ? styles.dialogOpen : styles.dialogClosed
      }`}
      dir="rtl"
    >
      {open && (
        <>
          <header className={styles.header}>
            <div className={styles.heading}>
              <span className={styles.headingIcon}>
                <AudioLines size={21} />
              </span>

              <div>
                <h2>ابزارهای صوتی</h2>

                <p>
                  ضبط مستقیم یا افزودن فایل صوتی
                </p>
              </div>
            </div>

            <button
              type="button"
              className={styles.closeButton}
              onClick={onClose}
              disabled={busy}
              aria-label="کوچک‌کردن پنل صوت"
              title="بستن پنل و ادامه ضبط"
            >
              <X size={19} />
            </button>
          </header>

          <div className={styles.content}>
            <div className={styles.destination}>
              <label htmlFor="audio-page-target">
                محل قرارگیری صوت
              </label>

              <select
                id="audio-page-target"
                value={pageId}
                onChange={(event) =>
                  setPageId(event.target.value)
                }
                disabled={busy}
              >
                {pages.map((page) => (
                  <option
                    key={page.id}
                    value={page.id}
                  >
                    صفحه{" "}
                    {page.pageNumber.toLocaleString("fa-IR")}
                  </option>
                ))}
              </select>
            </div>

            <div className={styles.importBox}>
              <div className={styles.importInfo}>
                <span className={styles.importIcon}>
                  <FolderOpen size={20} />
                </span>

                <div>
                  <strong>
                    انتخاب فایل از دستگاه
                  </strong>

                  <small>
                    MP3، WAV، M4A، OGG، AAC، WEBM
                  </small>
                </div>
              </div>

              <button
                type="button"
                className={styles.importButton}
                onClick={() =>
                  fileInputRef.current?.click()
                }
                disabled={busy}
              >
                {busy ? "در حال افزودن..." : "انتخاب فایل"}
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg,.opus,.webm,.flac"
                className={styles.fileInput}
                onChange={handleImportFile}
                disabled={busy}
              />
            </div>

            <div className={styles.separator}>
              <span />
              <small>یا ضبط مستقیم</small>
              <span />
            </div>

            {error && (
              <div className={styles.error}>
                <CircleAlert size={16} />
                {error}
              </div>
            )}
          </div>
        </>
      )}

      {/* IMPORTANT:
          This component stays mounted even
          when the sidebar panel is closed. */}

      <AudioRecorderPanel
        open={open}
        onClose={onClose}
        onExpand={onOpen}
        onSave={handleSaveRecording}
      />

      {open && (
        <footer className={styles.footer}>
          فایل صوتی پس از افزودن، در حافظه داخلی INKORA ذخیره می‌شود.
        </footer>
      )}
    </aside>
  );
}
