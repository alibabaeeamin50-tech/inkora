import {
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent
} from "react";
import { GitBranch, X } from "lucide-react";

import type { DocumentElement } from "../../documents/models/element.types";
import type { DocumentPage } from "../../documents/models/document.types";
import type { RoadmapElement } from "../models/roadmap.types";
import {
  ROADMAP_DESIGNS,
  ROADMAP_PALETTES,
  getRoadmapDesign,
  getRoadmapPalette
} from "../constants/roadmapStyles";
import { createRoadmap } from "../services/createRoadmap";
import { getRoadmapDefaults } from "../services/roadmapGeometry";
import { useDialogAccessibility } from "../../../shared/hooks/useDialogAccessibility";

import styles from "./RoadmapCreatorDialog.module.css";

interface RoadmapCreatorDialogProps {
  pages: Pick<DocumentPage, "id" | "pageNumber" | "elements">[];
  initialPageId?: string;
  initialSourceElementId?: string;
  initialElement?: RoadmapElement;
  onClose: () => void;
  onCreate: (pageId: string, roadmap: RoadmapElement) => void;
}

type CurveControl = "control1" | "control2";

const PREVIEW_START = { x: 42, y: 82 };
const PREVIEW_END = { x: 318, y: 82 };
const PREVIEW_LENGTH = PREVIEW_END.x - PREVIEW_START.x;

function getPreviewPoint(
  control: { x: number; y: number },
  origin: { x: number; y: number }
) {
  return {
    x: origin.x + PREVIEW_LENGTH * control.x,
    y: origin.y + PREVIEW_LENGTH * control.y
  };
}

function getElementLabel(element: DocumentElement): string {
  const typeLabels: Record<DocumentElement["type"], string> = {
    stroke: "دست‌نوشته",
    shape: "شکل",
    line: "خط",
    text: "متن",
    media: "رسانه",
    "sticky-note": "یادداشت چسبان",
    table: "جدول",
    chart: "نمودار",
    diagram: "دیاگرام",
    link: "پیوند",
    "task-list": "فهرست کارها",
    "text-card": "کادر متن",
    timeline: "تایم‌لاین",
    roadmap: "نقشه راه",
    icon: "آیکون"
  };
  const title =
    element.type === "text" || element.type === "sticky-note"
      ? element.text
      : element.type === "text-card"
        ? element.content
        : "title" in element
          ? element.title
          : undefined;
  const detail = typeof title === "string"
    ? title.replace(/<[^>]*>/g, "").trim()
    : "";
  const shortDetail = detail
    ? `: ${detail.replace(/\s+/g, " ").slice(0, 28)}`
    : "";
  return `${typeLabels[element.type]}${shortDetail} · ${element.id.slice(0, 5)}`;
}

export function RoadmapCreatorDialog({
  pages,
  initialPageId,
  initialSourceElementId,
  initialElement,
  onClose,
  onCreate
}: RoadmapCreatorDialogProps) {
  const firstPage =
    pages.find((page) => page.id === initialPageId) ??
    pages.find(
      (page) =>
        page.elements.filter((element) => element.type !== "roadmap")
          .length >= 2
    ) ??
    pages[0];
  const [pageId, setPageId] = useState(firstPage?.id ?? "");
  const page = pages.find((item) => item.id === pageId);
  const endpoints = useMemo(
    () => page?.elements.filter((element) => element.type !== "roadmap") ?? [],
    [page]
  );
  const defaultSourceId = endpoints.some(
    (element) => element.id === initialSourceElementId
  )
    ? initialSourceElementId
    : endpoints[0]?.id;
  const defaultTargetId = endpoints.find(
    (element) => element.id !== defaultSourceId
  )?.id;
  const initialSourceId = endpoints.some(
    (element) => element.id === initialElement?.sourceElementId
  )
    ? initialElement?.sourceElementId
    : defaultSourceId;
  const initialTargetId = endpoints.some(
    (element) => element.id === initialElement?.targetElementId
  )
    ? initialElement?.targetElementId
    : defaultTargetId;
  const [sourceElementId, setSourceElementId] =
    useState(initialSourceId ?? "");
  const [targetElementId, setTargetElementId] =
    useState(initialTargetId ?? "");
  const [designId, setDesignId] =
    useState<RoadmapElement["designId"]>(
      initialElement?.designId ?? "classic"
    );
  const [colorId, setColorId] =
    useState<RoadmapElement["colorId"]>(
      initialElement?.colorId ?? "violet"
    );
  const [control1, setControl1] = useState(
    initialElement?.control1 ?? getRoadmapDefaults().control1
  );
  const [control2, setControl2] = useState(
    initialElement?.control2 ?? getRoadmapDefaults().control2
  );
  const [error, setError] = useState<string | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    control: CurveControl;
  } | null>(null);
  const dialogRef = useDialogAccessibility<HTMLElement>(true, onClose);

  const design = getRoadmapDesign(designId);
  const palette = getRoadmapPalette(colorId);
  const control1Point = getPreviewPoint(control1, PREVIEW_START);
  const control2Point = getPreviewPoint(control2, PREVIEW_END);
  const previewPath = [
    `M ${PREVIEW_START.x} ${PREVIEW_START.y}`,
    `C ${control1Point.x} ${control1Point.y}`,
    `${control2Point.x} ${control2Point.y}`,
    `${PREVIEW_END.x} ${PREVIEW_END.y}`
  ].join(" ");

  const handlePageChange = (nextPageId: string) => {
    const nextPage = pages.find((item) => item.id === nextPageId);
    const nextEndpoints =
      nextPage?.elements.filter((element) => element.type !== "roadmap") ?? [];
    setPageId(nextPageId);
    setSourceElementId(nextEndpoints[0]?.id ?? "");
    setTargetElementId(nextEndpoints[1]?.id ?? "");
    setError(null);
  };

  const beginControlDrag = (
    event: ReactPointerEvent<SVGCircleElement>,
    control: CurveControl
  ) => {
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.ownerSVGElement?.setPointerCapture(event.pointerId);
    dragRef.current = { pointerId: event.pointerId, control };
  };

  const handlePreviewPointerMove = (
    event: ReactPointerEvent<SVGSVGElement>
  ) => {
    const active = dragRef.current;
    if (!active || active.pointerId !== event.pointerId) return;

    const bounds = event.currentTarget.getBoundingClientRect();
    const point = {
      x: ((event.clientX - bounds.left) / Math.max(1, bounds.width)) * 360,
      y: ((event.clientY - bounds.top) / Math.max(1, bounds.height)) * 164
    };
    const origin =
      active.control === "control1" ? PREVIEW_START : PREVIEW_END;
    const coefficients = {
      x: Math.max(-0.75, Math.min(1.75, (point.x - origin.x) / PREVIEW_LENGTH)),
      y: Math.max(-0.8, Math.min(0.8, (point.y - origin.y) / PREVIEW_LENGTH))
    };
    if (active.control === "control1") setControl1(coefficients);
    else setControl2(coefficients);
  };

  const endControlDrag = (
    event: ReactPointerEvent<SVGSVGElement>
  ) => {
    if (dragRef.current?.pointerId !== event.pointerId) return;
    dragRef.current = null;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // The pointer capture may already have been released.
    }
  };

  const handleCreate = () => {
    if (!page || endpoints.length < 2) return;
    try {
      const roadmap = createRoadmap(
        page.elements,
        sourceElementId,
        targetElementId,
        designId,
        colorId,
        { control1, control2 }
      );
      onCreate(
        page.id,
        initialElement
          ? {
              ...initialElement,
              sourceElementId,
              targetElementId,
              designId,
              colorId,
              control1,
              control2
            }
          : roadmap
      );
      onClose();
    } catch (createError) {
      setError(
        createError instanceof Error
          ? createError.message
          : "ساخت مسیر نقشه راه ناموفق بود."
      );
    }
  };

  const hasTwoEndpoints =
    endpoints.length >= 2 &&
    sourceElementId &&
    targetElementId &&
    sourceElementId !== targetElementId;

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
        aria-labelledby="roadmap-dialog-title"
        dir="rtl"
      >
        <header className={styles.header}>
          <div className={styles.heading}>
            <span className={styles.icon}><GitBranch size={20} /></span>
            <div>
              <h2 id="roadmap-dialog-title">
                {initialElement ? "ویرایش نقشه راه" : "ساخت نقشه راه"}
              </h2>
              <p>دو جزء در یک صفحه را وصل کن و با کشیدن دستگیره‌ها مسیر را شکل بده.</p>
            </div>
          </div>
          <button type="button" className={styles.close} onClick={onClose} aria-label="بستن">
            <X size={19} />
          </button>
        </header>

        <div className={styles.content}>
          <div className={styles.endpointFields}>
            <label className={styles.field}>
              <span>صفحه</span>
              <select
                value={pageId}
                disabled={Boolean(initialElement)}
                onChange={(event) => handlePageChange(event.target.value)}
              >
                {pages.map((item) => (
                  <option key={item.id} value={item.id}>
                    صفحه {item.pageNumber.toLocaleString("fa-IR")}
                  </option>
                ))}
              </select>
            </label>
            <label className={styles.field}>
              <span>از جزء</span>
              <select value={sourceElementId} onChange={(event) => setSourceElementId(event.target.value)}>
                {endpoints.map((element) => (
                  <option key={element.id} value={element.id}>
                    {getElementLabel(element)}
                  </option>
                ))}
              </select>
            </label>
            <label className={styles.field}>
              <span>به جزء</span>
              <select value={targetElementId} onChange={(event) => setTargetElementId(event.target.value)}>
                {endpoints.map((element) => (
                  <option key={element.id} value={element.id}>
                    {getElementLabel(element)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <section className={styles.previewSection}>
            <div className={styles.previewHeading}>
              <strong>مسیر منحنی</strong>
              <small>دو دستگیرهٔ بنفش را بکش و شکل مسیر را تعیین کن</small>
            </div>
            <svg
              className={styles.preview}
              viewBox="0 0 360 164"
              onPointerMove={handlePreviewPointerMove}
              onPointerUp={endControlDrag}
              onPointerCancel={endControlDrag}
            >
              <path
                d={previewPath}
                fill="none"
                stroke={palette.stroke}
                strokeWidth={design.width}
                strokeDasharray={design.dashArray}
                strokeLinecap="round"
              />
              <circle cx={PREVIEW_START.x} cy={PREVIEW_START.y} r="12" fill={palette.surface} stroke={palette.stroke} strokeWidth="2" />
              <circle cx={PREVIEW_END.x} cy={PREVIEW_END.y} r="12" fill={palette.surface} stroke={palette.stroke} strokeWidth="2" />
              <text x={PREVIEW_START.x} y="120" textAnchor="middle" className={styles.endpointLabel}>شروع</text>
              <text x={PREVIEW_END.x} y="120" textAnchor="middle" className={styles.endpointLabel}>پایان</text>
              <path d={`M ${PREVIEW_START.x} ${PREVIEW_START.y} L ${control1Point.x} ${control1Point.y} M ${PREVIEW_END.x} ${PREVIEW_END.y} L ${control2Point.x} ${control2Point.y}`} className={styles.controlLines} />
              <circle
                cx={control1Point.x}
                cy={control1Point.y}
                r="7"
                className={styles.handle}
                onPointerDown={(event) => beginControlDrag(event, "control1")}
              />
              <circle
                cx={control2Point.x}
                cy={control2Point.y}
                r="7"
                className={styles.handle}
                onPointerDown={(event) => beginControlDrag(event, "control2")}
              />
            </svg>
          </section>

          <label className={styles.field}>
            <span>طرح مسیر (۱۰ طرح)</span>
            <select
              value={designId}
              onChange={(event) =>
                setDesignId(event.target.value as RoadmapElement["designId"])
              }
            >
              {ROADMAP_DESIGNS.map((item) => (
                <option key={item.id} value={item.id}>{item.label}</option>
              ))}
            </select>
          </label>

          <section className={styles.colorSection}>
            <strong>رنگ مسیر (۱۰ رنگ)</strong>
            <div className={styles.colors}>
              {ROADMAP_PALETTES.map((paletteOption) => (
                <button
                  type="button"
                  key={paletteOption.id}
                  className={colorId === paletteOption.id ? styles.colorActive : styles.color}
                  onClick={() => setColorId(paletteOption.id)}
                  title={paletteOption.label}
                  aria-label={paletteOption.label}
                  aria-pressed={colorId === paletteOption.id}
                >
                  <span style={{ background: paletteOption.stroke }} />
                </button>
              ))}
            </div>
            <small>{palette.label}</small>
          </section>

          {endpoints.length < 2 && (
            <p className={styles.emptyMessage}>
              برای ساخت مسیر، ابتدا دست‌کم دو جزء به این صفحه اضافه کن.
            </p>
          )}
          {error && <p className={styles.error}>{error}</p>}
        </div>

        <footer className={styles.footer}>
          <button type="button" className={styles.cancel} onClick={onClose}>انصراف</button>
          <button
            type="button"
            className={styles.create}
            onClick={handleCreate}
            disabled={!hasTwoEndpoints}
          >
            <GitBranch size={16} />
            {initialElement ? "ذخیره تغییرها" : "ایجاد مسیر"}
          </button>
        </footer>
      </section>
    </div>
  );
}
