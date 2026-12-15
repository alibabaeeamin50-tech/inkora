import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent
} from "react";

import {
  Play,
  Pause,
  MoreVertical,
  Trash2,
  Minimize2,
  Maximize2,
  FileAudio,
  CircleAlert
} from "lucide-react";

import type {
  MediaElement,
  DocumentElement
} from "../../documents/models/element.types";

import {
  getAudioAttachment
} from "../services/audioStorageService";

import {
  formatAudioDuration
} from "../services/audioFileUtils";

import {
  AudioWaveform
} from "./AudioWaveform";

import styles from "./AudioPlayerCard.module.css";

interface AudioPlayerCardProps {
  element: MediaElement;
  pageId: string;

  pageWidth: number;
  pageHeight: number;

  getPageRect: () => DOMRect | null;

  onMove: (
    pageId: string,
    elementId: string,
    deltaX: number,
    deltaY: number
  ) => void;

  onDelete: (
    pageId: string,
    elementId: string
  ) => void;

  onUpdate: (
    pageId: string,
    elementId: string,
    changes: Partial<DocumentElement>
  ) => void;
}

interface DragState {
  pointerId: number;
  startX: number;
  startY: number;
  pageRect: DOMRect;
}

export function AudioPlayerCard({
  element,
  pageId,
  pageWidth,
  pageHeight,
  getPageRect,
  onMove,
  onDelete,
  onUpdate
}: AudioPlayerCardProps) {
  const audioRef =
    useRef<HTMLAudioElement>(null);

  const dragRef =
    useRef<DragState | null>(null);

  const [audioUrl, setAudioUrl] =
    useState<string | null>(null);

  const [duration, setDuration] =
    useState(element.durationMs ?? 0);

  const [currentTime, setCurrentTime] =
    useState(0);

  const [playing, setPlaying] =
    useState(false);

  const [menuOpen, setMenuOpen] =
    useState(false);

  const [audioError, setAudioError] =
    useState(false);

  const [loading, setLoading] =
    useState(true);

  const [dragOffset, setDragOffset] =
    useState({ x: 0, y: 0 });

  // ----------------------------------------
  // LOAD AUDIO BLOB
  // ----------------------------------------

  useEffect(() => {
    let cancelled = false;

    let objectUrl: string | null = null;

    async function loadAudio() {
      try {
        setLoading(true);
        setAudioError(false);

        const record = await getAudioAttachment(
          element.attachmentId
        );

        if (cancelled) return;

        if (!record) {
          throw new Error(
            "فایل صوتی در حافظه دستگاه پیدا نشد."
          );
        }

        objectUrl = URL.createObjectURL(
          record.blob
        );

        setAudioUrl(objectUrl);

      } catch (error) {
        console.error(
          "Loading audio attachment failed:",
          error
        );

        if (!cancelled) {
          setAudioError(true);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadAudio();

    return () => {
      cancelled = true;

      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [element.attachmentId]);

  // ----------------------------------------
  // PLAY / PAUSE
  // ----------------------------------------

  const togglePlayback = useCallback(async () => {
    const audio = audioRef.current;

    if (!audio || !audioUrl) return;

    try {
      if (audio.paused) {
        await audio.play();
      } else {
        audio.pause();
      }
    } catch (error) {
      console.error(
        "Audio playback failed:",
        error
      );

      setAudioError(true);
    }
  }, [audioUrl]);

  // ----------------------------------------
  // TIME UPDATE
  // ----------------------------------------

  const handleTimeUpdate = () => {
    const audio = audioRef.current;

    if (!audio) return;

    setCurrentTime(audio.currentTime * 1000);
  };

  const handleLoadedMetadata = () => {
    const audio = audioRef.current;

    if (!audio) return;

    const actualDuration =
      Number.isFinite(audio.duration)
        ? audio.duration * 1000
        : 0;

    if (actualDuration > 0) {
      setDuration(actualDuration);
    }
  };

  // ----------------------------------------
  // SEEK
  // ----------------------------------------

  const handleSeek = (
    value: number
  ) => {
    const audio = audioRef.current;

    if (!audio || !Number.isFinite(audio.duration)) {
      return;
    }

    const nextTime =
      Math.max(0, Math.min(value, 1000)) *
      audio.duration /
      1000;

    audio.currentTime = nextTime;

    setCurrentTime(nextTime * 1000);
  };

  const progress =
    duration > 0
      ? Math.min(1, currentTime / duration)
      : 0;

  // ----------------------------------------
  // DRAG
  // ----------------------------------------

  const handleDragStart = (
    event: ReactPointerEvent<HTMLDivElement>
  ) => {
    const target = event.target;

    if (
  target instanceof Element &&
  target.closest("button, input, [data-no-drag]")
) {
  return;
}

    if (
      event.pointerType === "mouse" &&
      event.button !== 0
    ) {
      return;
    }

    const pageRect = getPageRect();

    if (!pageRect) return;

    event.preventDefault();
    event.stopPropagation();

    event.currentTarget.setPointerCapture(
      event.pointerId
    );

    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      pageRect
    };
  };

  const handleDragMove = (
    event: ReactPointerEvent<HTMLDivElement>
  ) => {
    const drag = dragRef.current;

    if (
      !drag ||
      drag.pointerId !== event.pointerId
    ) {
      return;
    }

    setDragOffset({
      x: event.clientX - drag.startX,
      y: event.clientY - drag.startY
    });
  };

  const handleDragEnd = (
    event: ReactPointerEvent<HTMLDivElement>
  ) => {
    const drag = dragRef.current;

    if (
      !drag ||
      drag.pointerId !== event.pointerId
    ) {
      return;
    }

    const deltaX =
      (
        (event.clientX - drag.startX) /
        drag.pageRect.width
      ) * pageWidth;

    const deltaY =
      (
        (event.clientY - drag.startY) /
        drag.pageRect.height
      ) * pageHeight;

    dragRef.current = null;

    setDragOffset({
      x: 0,
      y: 0
    });

    if (
      Math.abs(deltaX) > 0.5 ||
      Math.abs(deltaY) > 0.5
    ) {
      onMove(
        pageId,
        element.id,
        deltaX,
        deltaY
      );
    }

    try {
      event.currentTarget.releasePointerCapture(
        event.pointerId
      );
    } catch {
      // Pointer already released.
    }
  };

  // ----------------------------------------
  // COMPACT MODE
  // ----------------------------------------

  const toggleCompact = () => {
    const compact = !element.compact;

    onUpdate(
      pageId,
      element.id,
      {
        compact,

        size: compact
          ? {
              width: 250,
              height: 64
            }
          : {
              width: 430,
              height: 132
            }
      }
    );

    setMenuOpen(false);
  };

  // ----------------------------------------
  // DELETE
  // ----------------------------------------

  const handleDelete = () => {
    setMenuOpen(false);

    audioRef.current?.pause();

    onDelete(
      pageId,
      element.id
    );
  };

  // ----------------------------------------
  // STYLE
  // ----------------------------------------

  const cardStyle = {
    transform: `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0)`
  } as CSSProperties;

  // ========================================
  // RENDER
  // ========================================

  return (
    <article
      className={`${styles.card} ${
        element.compact ? styles.compact : ""
      }`}
      style={cardStyle}
      onPointerDown={(event) =>
        event.stopPropagation()
      }
      onClick={(event) =>
        event.stopPropagation()
      }
    >
      {/* HIDDEN AUDIO ELEMENT */}

      {audioUrl && (
        <audio
          ref={audioRef}
          src={audioUrl}
          preload="metadata"
          onTimeUpdate={handleTimeUpdate}
          onLoadedMetadata={handleLoadedMetadata}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => setPlaying(false)}
          onError={() => setAudioError(true)}
        />
      )}

      {/* CARD HEADER */}

      <div
        className={styles.dragHandle}
        onPointerDown={handleDragStart}
        onPointerMove={handleDragMove}
        onPointerUp={handleDragEnd}
        onPointerCancel={handleDragEnd}
      >
        <span className={styles.fileIcon}>
          <FileAudio size={18} />
        </span>

        <div className={styles.titleArea}>
          <strong title={element.title ?? "فایل صوتی"}>
            {element.title ?? "فایل صوتی"}
          </strong>

          {!element.compact && (
            <small>
              {duration > 0
                ? formatAudioDuration(duration)
                : loading
                  ? "در حال آماده‌سازی"
                  : "فایل صوتی"}
            </small>
          )}
        </div>

        <button
  type="button"
  data-no-drag
  className={styles.menuButton}
  onPointerDown={(event) => event.stopPropagation()}
  onClick={(event) => {
    event.stopPropagation();
    setMenuOpen((value) => !value);
  }}
  aria-label="تنظیمات فایل صوتی"
  title="گزینه‌ها"
>
  <MoreVertical size={18} />
</button>

        {menuOpen && (
          <div
            className={styles.menu}
            onPointerDown={(event) =>
              event.stopPropagation()
            }
          >
            <button
              type="button"
              onClick={toggleCompact}
            >
              {element.compact ? (
                <Maximize2 size={15} />
              ) : (
                <Minimize2 size={15} />
              )}

              {element.compact
                ? "بزرگ‌کردن کارت"
                : "کوچک‌کردن کارت"}
            </button>

            <button
              type="button"
              className={styles.menuDelete}
              onClick={handleDelete}
            >
              <Trash2 size={15} />
              حذف از صفحه
            </button>
          </div>
        )}
      </div>

      {/* PLAYER */}

      {!element.compact && (
        <div className={styles.player}>
          <button
            type="button"
            className={styles.playButton}
            onClick={() => void togglePlayback()}
            disabled={loading || audioError || !audioUrl}
            aria-label={
              playing ? "توقف پخش" : "پخش"
            }
          >
            {playing
              ? <Pause size={18} />
              : <Play size={18} />}
          </button>

          <div className={styles.timeline}>
            {audioError ? (
              <div className={styles.audioError}>
                <CircleAlert size={15} />
                فایل صوتی در دسترس نیست.
              </div>
            ) : loading ? (
              <div className={styles.loading}>
                در حال آماده‌سازی فایل صوتی...
              </div>
            ) : (
              <>
                <AudioWaveform
                  seed={element.attachmentId}
                  progress={progress}
                  bars={42}
                  color="#776BE3"
                />

                <input
                  className={styles.seek}
                  type="range"
                  min="0"
                  max="1000"
                  step="1"
                  value={Math.round(progress * 1000)}
                  onChange={(event) =>
                    handleSeek(
                      Number(event.target.value)
                    )
                  }
                  aria-label="موقعیت پخش صوت"
                  disabled={duration <= 0}
                />

                <div className={styles.timeLabels}>
                  <span>
                    {formatAudioDuration(currentTime)}
                  </span>

                  <span>
                    {formatAudioDuration(duration)}
                  </span>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {element.compact && (
        <div className={styles.compactPlayer}>
          <button
            type="button"
            className={styles.playButton}
            onClick={() => void togglePlayback()}
            disabled={loading || audioError || !audioUrl}
            aria-label={playing ? "توقف" : "پخش"}
          >
            {playing
              ? <Pause size={16} />
              : <Play size={16} />}
          </button>

          <span>
            {playing ? "در حال پخش" : "فایل صوتی"}
          </span>
        </div>
      )}
    </article>
  );
}