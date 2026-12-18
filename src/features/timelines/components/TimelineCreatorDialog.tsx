import { useState } from "react";
import { CalendarRange, X } from "lucide-react";

import type { DocumentPage } from "../../documents/models/document.types";
import type { TimelineElement } from "../models/timeline.types";
import {
  TIMELINE_DESIGNS,
  TIMELINE_PALETTES
} from "../constants/timelineStyles";
import { createTimeline } from "../services/timelineUtils";
import { useDialogAccessibility } from "../../../shared/hooks/useDialogAccessibility";
import styles from "./TimelineCreatorDialog.module.css";

interface TimelineCreatorDialogProps {
  pages: Pick<DocumentPage, "id" | "pageNumber">[];
  initialPageId?: string;
  initialElement?: TimelineElement;
  onClose: () => void;
  onCreate: (pageId: string, element: TimelineElement) => void;
}

export function TimelineCreatorDialog({
  pages,
  initialPageId,
  initialElement,
  onClose,
  onCreate
}: TimelineCreatorDialogProps) {
  const dialogRef = useDialogAccessibility<HTMLElement>(true, onClose);
  const [pageId, setPageId] = useState(
    initialPageId ?? pages[0]?.id ?? ""
  );
  const [title, setTitle] = useState(
    initialElement?.title ?? "برنامه زمانی"
  );
  const [eventTitle, setEventTitle] = useState(
    initialElement?.entries[0]?.title ?? "شروع"
  );
  const [phase, setPhase] = useState(
    initialElement?.entries[0]?.phase ?? ""
  );
  const [date, setDate] = useState(
    initialElement?.entries[0]?.date ?? ""
  );
  const [designId, setDesignId] =
    useState<TimelineElement["designId"]>(
      initialElement?.designId ?? "classic"
    );
  const [colorId, setColorId] =
    useState<TimelineElement["colorId"]>(
      initialElement?.colorId ?? "violet"
    );

  const handleCreate = () => {
    if (!pageId || !title.trim() || !eventTitle.trim()) return;

    const timeline = createTimeline(
        title.trim(),
        {
          title: eventTitle.trim(),
          phase: phase.trim(),
          date,
          status: "in-progress"
        },
        designId,
        colorId
    );
    onCreate(
      pageId,
      initialElement
        ? {
            ...initialElement,
            title: title.trim(),
            entries: initialElement.entries.length
              ? initialElement.entries.map((entry, index) =>
                  index === 0
                    ? {
                        ...entry,
                        title: eventTitle.trim(),
                        phase: phase.trim(),
                        date
                      }
                    : entry
                )
              : timeline.entries,
            designId,
            colorId
          }
        : timeline
    );
    onClose();
  };

  return (
    <div
      className={styles.overlay}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        ref={dialogRef}
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="timeline-dialog-title"
        dir="rtl"
      >
        <header className={styles.header}>
          <div className={styles.heading}>
            <span className={styles.icon}><CalendarRange size={21} /></span>
            <div>
              <h2 id="timeline-dialog-title">
                {initialElement ? "ویرایش تایم‌لاین" : "ساخت تایم‌لاین عمودی"}
              </h2>
              <p>عنوان، رویداد آغازین و ظاهر تایم‌لاین را انتخاب کن.</p>
            </div>
          </div>
          <button type="button" className={styles.close} onClick={onClose} aria-label="بستن">
            <X size={19} />
          </button>
        </header>

        <div className={styles.content}>
          <div className={styles.fields}>
            <label className={styles.field}>
              <span>عنوان تایم‌لاین</span>
              <input value={title} maxLength={100} onChange={(event) => setTitle(event.target.value)} />
            </label>
            <label className={styles.field}>
              <span>صفحه مقصد</span>
              <select
                value={pageId}
                disabled={Boolean(initialElement)}
                onChange={(event) => setPageId(event.target.value)}
              >
                {pages.map((page) => (
                  <option key={page.id} value={page.id}>
                    صفحه {page.pageNumber.toLocaleString("fa-IR")}
                  </option>
                ))}
              </select>
            </label>
            <label className={styles.field}>
              <span>نام رویداد آغازین</span>
              <input value={eventTitle} maxLength={100} onChange={(event) => setEventTitle(event.target.value)} />
            </label>
            <label className={styles.field}>
              <span>مرحله / توضیح کوتاه</span>
              <input value={phase} maxLength={100} onChange={(event) => setPhase(event.target.value)} />
            </label>
            <label className={styles.field}>
              <span>تاریخ</span>
              <input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
            </label>
          </div>

          <label className={styles.field}>
            <span>طرح کارت‌ها</span>
            <select value={designId} onChange={(event) => setDesignId(event.target.value as TimelineElement["designId"])}>
              {TIMELINE_DESIGNS.map((design) => (
                <option key={design.id} value={design.id}>{design.label}</option>
              ))}
            </select>
          </label>

          <section className={styles.section}>
            <strong>رنگ‌بندی ({TIMELINE_PALETTES.length} رنگ)</strong>
            <div className={styles.palettes}>
              {TIMELINE_PALETTES.map((palette) => (
                <button
                  key={palette.id}
                  type="button"
                  className={colorId === palette.id ? styles.paletteActive : styles.palette}
                  onClick={() => setColorId(palette.id)}
                  title={palette.label}
                  aria-label={palette.label}
                  aria-pressed={colorId === palette.id}
                >
                  <span style={{ background: palette.accent }} />
                  <span style={{ background: palette.rail }} />
                  <span style={{ background: palette.surface }} />
                </button>
              ))}
            </div>
            <small>{TIMELINE_PALETTES.find((palette) => palette.id === colorId)?.label}</small>
          </section>
        </div>

        <footer className={styles.footer}>
          <button type="button" className={styles.cancel} onClick={onClose}>انصراف</button>
          <button
            type="button"
            className={styles.create}
            onClick={handleCreate}
            disabled={!pageId || !title.trim() || !eventTitle.trim()}
          >
            <CalendarRange size={16} />
            {initialElement ? "ذخیره تغییرها" : "ایجاد تایم‌لاین"}
          </button>
        </footer>
      </section>
    </div>
  );
}
