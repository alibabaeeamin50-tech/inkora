import {
  useEffect,
  useState
} from "react";

import {
  Mic,
  Pause,
  Play,
  Square,
  Trash2,
  Save,
   Maximize2,
  X,
  CircleAlert
} from "lucide-react";

import {
  useAudioRecorder
} from "../hooks/useAudioRecorder";

import {
  formatAudioDuration
} from "../services/audioFileUtils";

import {
  AudioWaveform
} from "./AudioWaveform";

import styles from "./AudioRecorderPanel.module.css";

interface AudioRecorderPanelProps {
  open: boolean;
  onClose: () => void;
  onExpand: () => void;

  onSave: (
    blob: Blob,
    durationMs: number
  ) => Promise<void>;
}

export function AudioRecorderPanel({
  open,
  onClose,
  onExpand,
  onSave
}: AudioRecorderPanelProps) {
  const recorder = useAudioRecorder();

  const [saving, setSaving] =
    useState(false);

  const [saveError, setSaveError] =
    useState<string | null>(null);

  const [previewUrl, setPreviewUrl] =
    useState<string | null>(null);

  useEffect(() => {
    if (!recorder.recordingBlob) {
      setPreviewUrl(null);
      return;
    }

    const url = URL.createObjectURL(
      recorder.recordingBlob
    );

    setPreviewUrl(url);

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [recorder.recordingBlob]);

  const handleSave = async () => {
    if (!recorder.recordingBlob || saving) {
      return;
    }

    setSaving(true);
    setSaveError(null);

    try {
      await onSave(
        recorder.recordingBlob,
        recorder.elapsedMs
      );

      recorder.discardRecording();

    } catch (error) {
      setSaveError(
        error instanceof Error
          ? error.message
          : "ذخیره ضبط صدا ناموفق بود."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDiscard = () => {
    setSaveError(null);
    recorder.discardRecording();
  };


  // ----------------------------------------
  // FLOATING MINI RECORDER
  // ----------------------------------------

  if (!open) {
    if (recorder.status === "idle") {
      return null;
    }

    return (
      <aside
        className={styles.miniDock}
        dir="rtl"
      >
        <div className={styles.miniHeader}>
          <div className={styles.miniStatus}>
            <span
              className={
                recorder.status === "recording"
                  ? styles.liveDot
                  : styles.stillDot
              }
            />

            <strong>
              {recorder.status === "recording"
                ? "در حال ضبط"
                : recorder.status === "paused"
                  ? "ضبط متوقف"
                  : "ضبط آماده ذخیره"}
            </strong>
          </div>

          <strong className={styles.miniTimer}>
            {formatAudioDuration(recorder.elapsedMs)}
          </strong>

          <button
            type="button"
            onClick={onExpand}
            title="بازکردن پنل ضبط"
            aria-label="بازکردن پنل ضبط"
          >
            <Maximize2 size={16} />
          </button>
        </div>

        {previewUrl && recorder.status === "ready" && (
          <audio
            className={styles.miniAudio}
            src={previewUrl}
            controls
            preload="metadata"
          />
        )}

        {recorder.error && (
          <div className={styles.miniError}>
            {recorder.error}
          </div>
        )}

        {saveError && (
          <div className={styles.miniError}>
            {saveError}
          </div>
        )}

        <div className={styles.miniControls}>
          {recorder.status === "recording" && (
            <>
              <button
                type="button"
                onClick={recorder.pauseRecording}
                className={styles.miniPause}
              >
                <Pause size={15} />
                مکث
              </button>

              <button
                type="button"
                onClick={recorder.stopRecording}
                className={styles.miniStop}
              >
                <Square size={14} />
                پایان
              </button>

              <button
                type="button"
                onClick={handleDiscard}
                className={styles.miniDelete}
              >
                <Trash2 size={15} />
              </button>
            </>
          )}

          {recorder.status === "paused" && (
            <>
              <button
                type="button"
                onClick={recorder.resumeRecording}
                className={styles.miniPrimary}
              >
                <Play size={15} />
                ادامه
              </button>

              <button
                type="button"
                onClick={recorder.stopRecording}
                className={styles.miniStop}
              >
                <Square size={14} />
                پایان
              </button>

              <button
                type="button"
                onClick={handleDiscard}
                className={styles.miniDelete}
              >
                <Trash2 size={15} />
              </button>
            </>
          )}

          {recorder.status === "ready" && (
            <>
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={saving}
                className={styles.miniPrimary}
              >
                <Save size={15} />
                {saving ? "در حال ذخیره..." : "ذخیره"}
              </button>

              <button
                type="button"
                onClick={handleDiscard}
                disabled={saving}
                className={styles.miniDelete}
              >
                <Trash2 size={15} />
                حذف
              </button>
            </>
          )}
        </div>
      </aside>
    );
  }


  return (
    <section className={styles.panel}>
      <header className={styles.header}>
        <div className={styles.heading}>

            <button
  type="button"
  className={styles.closeButton}
  onClick={onClose}
  title="کوچک‌کردن پنل و ادامه ضبط"
  aria-label="کوچک‌کردن پنل"
>
  <X size={17} />
</button>
          <span className={styles.micIcon}>
            <Mic size={19} />
          </span>

          <div>
            <strong>ضبط صدا</strong>
            <small>
              ضبط مستقیم با میکروفون دستگاه
            </small>
          </div>
        </div>

        <span
          className={`${styles.status} ${
            recorder.status === "recording"
              ? styles.statusRecording
              : recorder.status === "ready"
                ? styles.statusReady
                : ""
          }`}
        >
          {recorder.status === "recording"
            ? "در حال ضبط"
            : recorder.status === "paused"
              ? "متوقف موقت"
              : recorder.status === "ready"
                ? "آماده ذخیره"
                : "آماده شروع"}
        </span>
      </header>

      <div className={styles.recorderBody}>
        <div className={styles.timer}>
          {formatAudioDuration(recorder.elapsedMs)}
        </div>

        <AudioWaveform
          seed="recording-preview"
          bars={42}
          color="#786CE5"
          progress={
            recorder.status === "recording"
              ? 1
              : recorder.status === "ready"
                ? 1
                : 0
          }
        />

        {recorder.status === "ready" &&
          previewUrl && (
            <audio
              className={styles.previewAudio}
              src={previewUrl}
              controls
              preload="metadata"
            />
          )}

        {recorder.error && (
          <div className={styles.error}>
            <CircleAlert size={15} />
            <span>{recorder.error}</span>
          </div>
        )}

        {saveError && (
          <div className={styles.error}>
            <CircleAlert size={15} />
            <span>{saveError}</span>
          </div>
        )}

        <div className={styles.controls}>
          {recorder.status === "idle" && (
            <button
              type="button"
              className={styles.primaryButton}
              onClick={() =>
                void recorder.startRecording()
              }
            >
              <Mic size={17} />
              شروع ضبط
            </button>
          )}

          {recorder.status === "recording" && (
            <>
              <button
                type="button"
                className={styles.pauseButton}
                onClick={recorder.pauseRecording}
                title="توقف موقت"
              >
                <Pause size={17} />
                مکث
              </button>

              <button
                type="button"
                className={styles.stopButton}
                onClick={recorder.stopRecording}
                title="پایان ضبط"
              >
                <Square size={15} />
                پایان ضبط
              </button>

              <button
                type="button"
                className={styles.deleteButton}
                onClick={handleDiscard}
                title="حذف ضبط"
              >
                <Trash2 size={17} />
              </button>
            </>
          )}

          {recorder.status === "paused" && (
            <>
              <button
                type="button"
                className={styles.primaryButton}
                onClick={recorder.resumeRecording}
              >
                <Play size={16} />
                ادامه ضبط
              </button>

              <button
                type="button"
                className={styles.stopButton}
                onClick={recorder.stopRecording}
              >
                <Square size={15} />
                پایان ضبط
              </button>

              <button
                type="button"
                className={styles.deleteButton}
                onClick={handleDiscard}
              >
                <Trash2 size={17} />
              </button>
            </>
          )}

          {recorder.status === "ready" && (
            <>
              <button
                type="button"
                className={styles.primaryButton}
                onClick={() => void handleSave()}
                disabled={saving}
              >
                <Save size={16} />
                {saving ? "در حال ذخیره..." : "ذخیره و افزودن"}
              </button>

              <button
                type="button"
                className={styles.deleteButton}
                onClick={handleDiscard}
                disabled={saving}
              >
                <Trash2 size={17} />
                حذف
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}