import { useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { CalendarPlus, ChevronDown, ChevronLeft, Grip, Palette, Plus, Trash2, X } from "lucide-react";

import type { DocumentElement } from "../../documents/models/element.types";
import type { TimelineElement as TimelineModel, TimelineEntry, TimelineStatus } from "../models/timeline.types";
import { getTimelinePalette, TIMELINE_DESIGNS, TIMELINE_PALETTES } from "../constants/timelineStyles";
import { addTimelineEntry, fitTimeline, getTimelineChildren, getTimelineRoots, removeTimelineSubtree, updateTimelineEntry } from "../services/timelineUtils";
import styles from "./TimelineElement.module.css";

interface TimelineElementProps {
  element: TimelineModel;
  pageId: string;
  pageWidth: number;
  pageHeight: number;
  getPageRect: () => DOMRect | null;
  onUpdate: (pageId: string, elementId: string, changes: Partial<DocumentElement>) => void;
  onMove: (pageId: string, elementId: string, deltaX: number, deltaY: number) => void;
  onDelete: (pageId: string, elementId: string) => void;
}

interface DragState {
  pointerId: number;
  startX: number;
  startY: number;
  pageRect: DOMRect;
}

const STATUS_LABELS: Record<TimelineStatus, string> = {
  completed: "انجام‌شده",
  "in-progress": "در حال انجام",
  upcoming: "پیش‌رو"
};

export function TimelineElement({
  element,
  pageId,
  pageWidth,
  pageHeight,
  getPageRect,
  onUpdate,
  onMove,
  onDelete
}: TimelineElementProps) {
  const firstEntryId = element.entries[0]?.id ?? "";
  const [selectedEntryId, setSelectedEntryId] = useState(firstEntryId);
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(new Set());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const dragRef = useRef<DragState | null>(null);
  const selectedEntry = element.entries.find((entry) => entry.id === selectedEntryId);
  const palette = getTimelinePalette(element.colorId);
  const rootStyle = {
    "--timeline-accent": palette.accent,
    "--timeline-rail": palette.rail,
    "--timeline-surface": palette.surface,
    "--timeline-border": palette.border,
    "--timeline-text": palette.text,
    "--timeline-muted": palette.muted
  } as CSSProperties;

  const updateTimeline = (next: TimelineModel) => {
    onUpdate(pageId, element.id, fitTimeline(next));
  };

  const handleAddRoot = () => {
    const next = addTimelineEntry(element);
    setSelectedEntryId(next.entries[next.entries.length - 1]?.id ?? "");
    updateTimeline(next);
  };

  const handleAddBranch = () => {
    if (!selectedEntry) return;
    const next = addTimelineEntry(element, selectedEntry.id);
    setSelectedEntryId(next.entries[next.entries.length - 1]?.id ?? "");
    updateTimeline(next);
  };

  const handleDeleteEntry = () => {
    if (!selectedEntry) return;
    const next = removeTimelineSubtree(element, selectedEntry.id);
    setSelectedEntryId(next.entries[0]?.id ?? "");
    updateTimeline(next);
  };

  const handleDragStart = (event: ReactPointerEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    const pageRect = getPageRect();
    if (!pageRect) return;
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      pageRect
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleDragMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    setDragOffset({ x: event.clientX - drag.startX, y: event.clientY - drag.startY });
  };

  const handleDragEnd = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    const deltaX = ((event.clientX - drag.startX) / drag.pageRect.width) * pageWidth;
    const deltaY = ((event.clientY - drag.startY) / drag.pageRect.height) * pageHeight;
    dragRef.current = null;
    setDragOffset({ x: 0, y: 0 });
    if (Math.abs(deltaX) > 0.5 || Math.abs(deltaY) > 0.5) {
      onMove(pageId, element.id, deltaX, deltaY);
    }

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const updateEntry = (
    entryId: string,
    changes: Partial<Pick<TimelineEntry, "title" | "phase" | "date" | "status">>
  ) => updateTimeline(updateTimelineEntry(element, entryId, changes));

  const toggleCollapsed = (entryId: string) => {
    setCollapsedIds((previous) => {
      const next = new Set(previous);
      if (next.has(entryId)) next.delete(entryId);
      else next.add(entryId);
      return next;
    });
  };

  const renderCard = (entry: TimelineEntry, branch = false) => {
    return (
      <div
        key={entry.id}
        className={branch ? styles.branchNode : styles.rootNode}
        data-timeline-row
        data-timeline-entry-id={entry.id}
      >
        <span className={`${styles.marker} ${branch ? styles.branchMarker : ""}`} data-status={entry.status} />
        <div className={styles.nodeContent}>
          <article
            className={`${styles.card} ${selectedEntryId === entry.id ? styles.selected : ""}`}
            data-status={entry.status}
            onPointerDown={(event) => {
              event.stopPropagation();
              setSelectedEntryId(entry.id);
            }}
            onClick={(event) => {
              event.stopPropagation();
              setSelectedEntryId(entry.id);
            }}
          >
            {branch && <span className={styles.branchBadge}>شاخه</span>}
            <input
              className={styles.eventTitle}
              aria-label={`عنوان رویداد ${entry.title || "جدید"}`}
              value={entry.title}
              maxLength={100}
              onChange={(event) => updateEntry(entry.id, { title: event.target.value })}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => event.stopPropagation()}
              placeholder="عنوان رویداد"
            />
            <input
              className={styles.phase}
              aria-label="مرحله یا توضیح"
              value={entry.phase}
              maxLength={120}
              onChange={(event) => updateEntry(entry.id, { phase: event.target.value })}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => event.stopPropagation()}
              placeholder="مرحله یا توضیح کوتاه"
            />
            <div className={styles.cardFooter}>
              <input
                type="date"
                aria-label="تاریخ رویداد"
                value={entry.date}
                onChange={(event) => updateEntry(entry.id, { date: event.target.value })}
                onPointerDown={(event) => event.stopPropagation()}
                onClick={(event) => event.stopPropagation()}
              />
              <select
                aria-label="وضعیت رویداد"
                value={entry.status}
                onChange={(event) => updateEntry(entry.id, { status: event.target.value as TimelineStatus })}
                onPointerDown={(event) => event.stopPropagation()}
                onClick={(event) => event.stopPropagation()}
              >
                {Object.entries(STATUS_LABELS).map(([status, label]) => (
                  <option key={status} value={status}>{label}</option>
                ))}
              </select>
            </div>
          </article>
        </div>
      </div>
    );
  };

  const roots = getTimelineRoots(element.entries);
  const rootEntries = roots.length > 0
    ? roots
    : element.entries.slice(0, 1);

  const renderRows = (
    parentId: string | undefined,
    ancestors: Set<string>
  ): ReactNode[] => {
    const entries = parentId
      ? getTimelineChildren(element.entries, parentId)
      : rootEntries;

    return entries.flatMap((entry) => {
      if (ancestors.has(entry.id)) return [];

      const nextAncestors = new Set(ancestors);
      nextAncestors.add(entry.id);

      const rows: ReactNode[] = [
        renderCard(entry, Boolean(entry.parentId))
      ];

      if (!collapsedIds.has(entry.id)) {
        rows.push(...renderRows(entry.id, nextAncestors));
      }

      return rows;
    });
  };

  return (
    <section
      className={styles.root}
      data-design={element.designId}
      style={{ ...rootStyle, transform: `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0)` }}
      aria-label={element.title || "تایم‌لاین عمودی"}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
    >
      <header className={styles.toolbar}>
        <button
          type="button"
          className={styles.dragHandle}
          onPointerDown={handleDragStart}
          onPointerMove={handleDragMove}
          onPointerUp={handleDragEnd}
          onPointerCancel={handleDragEnd}
          aria-label="جابجایی تایم‌لاین"
          title="برای جابجایی بکشید"
        >
          <Grip size={15} />
        </button>
        <strong className={styles.timelineTitle}>{element.title}</strong>
        <button type="button" onClick={handleAddRoot} title="افزودن رویداد اصلی" aria-label="افزودن رویداد اصلی">
          <CalendarPlus size={15} />
        </button>
        <button type="button" onClick={handleAddBranch} disabled={!selectedEntry} title="افزودن شاخه" aria-label="افزودن شاخه">
          <Plus size={15} />
        </button>
        {selectedEntry && getTimelineChildren(element.entries, selectedEntry.id).length > 0 && (
          <button
            type="button"
            onClick={() => toggleCollapsed(selectedEntry.id)}
            title={collapsedIds.has(selectedEntry.id) ? "بازکردن شاخه‌ها" : "بستن شاخه‌ها"}
            aria-label={collapsedIds.has(selectedEntry.id) ? "بازکردن شاخه‌ها" : "بستن شاخه‌ها"}
          >
            {collapsedIds.has(selectedEntry.id) ? <ChevronLeft size={15} /> : <ChevronDown size={15} />}
          </button>
        )}
        <button type="button" onClick={() => setSettingsOpen((open) => !open)} title="تغییر طرح و رنگ" aria-label="تغییر طرح و رنگ">
          <Palette size={15} />
        </button>
        <button type="button" className={styles.deleteButton} onClick={handleDeleteEntry} disabled={!selectedEntry} title="حذف رویداد و شاخه‌های آن" aria-label="حذف رویداد">
          <Trash2 size={15} />
        </button>
        <button type="button" className={styles.closeButton} onClick={() => onDelete(pageId, element.id)} title="حذف تایم‌لاین" aria-label="حذف تایم‌لاین">
          <X size={15} />
        </button>
      </header>

      {settingsOpen && (
        <section className={styles.settings} aria-label="تنظیمات تایم‌لاین">
          <div className={styles.settingsHeader}>
            <strong>طرح و رنگ</strong>
            <button type="button" onClick={() => setSettingsOpen(false)} aria-label="بستن تنظیمات"><X size={14} /></button>
          </div>
          <select
            aria-label="طرح تایم‌لاین"
            value={element.designId}
            onChange={(event) => updateTimeline({ ...element, designId: event.target.value as TimelineModel["designId"] })}
          >
            {TIMELINE_DESIGNS.map((design) => <option key={design.id} value={design.id}>{design.label}</option>)}
          </select>
          <div className={styles.paletteGrid}>
            {TIMELINE_PALETTES.map((item) => (
              <button
                key={item.id}
                type="button"
                className={element.colorId === item.id ? styles.paletteActive : styles.palette}
                onClick={() => updateTimeline({ ...element, colorId: item.id })}
                title={item.label}
                aria-label={item.label}
                aria-pressed={element.colorId === item.id}
              >
                <span style={{ background: item.accent }} />
                <span style={{ background: item.rail }} />
                <span style={{ background: item.surface }} />
              </button>
            ))}
          </div>
        </section>
      )}

      <div className={styles.timelineList} data-timeline-list>
        <span className={styles.spine} />
        {renderRows(undefined, new Set())}
      </div>
    </section>
  );
}
