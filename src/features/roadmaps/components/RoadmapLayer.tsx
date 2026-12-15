import {
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent
} from "react";

import type { DocumentElement } from "../../documents/models/element.types";
import type { RoadmapElement } from "../models/roadmap.types";
import {
  getRoadmapDesign,
  getRoadmapPalette
} from "../constants/roadmapStyles";
import {
  getRoadmapGeometry,
  setRoadmapControlPoint
} from "../services/roadmapGeometry";

import styles from "./RoadmapLayer.module.css";

interface RoadmapLayerProps {
  pageId: string;
  elements: DocumentElement[];
  pageWidth: number;
  pageHeight: number;
  selectedElementId: string | null;
  canEdit: boolean;
  onSelect: (elementId: string) => void;
  onUpdate: (
    pageId: string,
    elementId: string,
    changes: Partial<DocumentElement>
  ) => void;
}

interface ControlDrag {
  roadmap: RoadmapElement;
  control: "control1" | "control2";
  pointerId: number;
  changes?: Partial<RoadmapElement>;
}

function getArrowPath(
  end: { x: number; y: number },
  control: { x: number; y: number },
  size: number
): string {
  const angle = Math.atan2(end.y - control.y, end.x - control.x);
  const backX = end.x - Math.cos(angle) * size;
  const backY = end.y - Math.sin(angle) * size;
  const wing = size * 0.55;
  const leftX = backX + Math.cos(angle + Math.PI / 2) * wing;
  const leftY = backY + Math.sin(angle + Math.PI / 2) * wing;
  const rightX = backX + Math.cos(angle - Math.PI / 2) * wing;
  const rightY = backY + Math.sin(angle - Math.PI / 2) * wing;
  return `M ${end.x} ${end.y} L ${leftX} ${leftY} L ${rightX} ${rightY} Z`;
}

function getPagePoint(
  event: ReactPointerEvent<SVGSVGElement>,
  pageWidth: number,
  pageHeight: number
) {
  const bounds = event.currentTarget.getBoundingClientRect();
  return {
    x: ((event.clientX - bounds.left) / Math.max(1, bounds.width)) * pageWidth,
    y: ((event.clientY - bounds.top) / Math.max(1, bounds.height)) * pageHeight
  };
}

export function RoadmapLayer({
  pageId,
  elements,
  pageWidth,
  pageHeight,
  selectedElementId,
  canEdit,
  onSelect,
  onUpdate
}: RoadmapLayerProps) {
  const dragRef = useRef<ControlDrag | null>(null);
  const [controlDraft, setControlDraft] = useState<{
    roadmapId: string;
    changes: Partial<RoadmapElement>;
  } | null>(null);
  const roadmaps = elements.filter(
    (element): element is RoadmapElement =>
      element.type === "roadmap" && !element.hidden
  );

  const handlePointerMove = (
    event: ReactPointerEvent<SVGSVGElement>
  ) => {
    const active = dragRef.current;
    if (
      !active ||
      active.pointerId !== event.pointerId ||
      active.roadmap.locked
    ) return;

    const geometry = getRoadmapGeometry(active.roadmap, elements);
    if (!geometry) return;

    const point = getPagePoint(event, pageWidth, pageHeight);
    const changes = setRoadmapControlPoint(
      geometry,
      active.control,
      point
    );
    active.changes = changes;
    setControlDraft({
      roadmapId: active.roadmap.id,
      changes
    });
  };

  const handlePointerUp = (
    event: ReactPointerEvent<SVGSVGElement>
  ) => {
    const active = dragRef.current;
    if (!active || active.pointerId !== event.pointerId) return;
    dragRef.current = null;
    setControlDraft(null);
    if (active.changes) {
      onUpdate(pageId, active.roadmap.id, active.changes);
    }
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // The pointer capture may already have been released.
    }
  };

  return (
    <svg
      className={styles.layer}
      viewBox={`0 0 ${pageWidth} ${pageHeight}`}
      width={pageWidth}
      height={pageHeight}
      aria-label="مسیرهای نقشه راه"
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      {roadmaps.map((roadmap) => {
        const displayedRoadmap = controlDraft?.roadmapId === roadmap.id
          ? { ...roadmap, ...controlDraft.changes }
          : roadmap;
        const geometry = getRoadmapGeometry(displayedRoadmap, elements);
        if (!geometry) return null;

        const design = getRoadmapDesign(displayedRoadmap.designId);
        const palette = getRoadmapPalette(displayedRoadmap.colorId);
        const selected = canEdit && selectedElementId === roadmap.id;
        const path = [
          `M ${geometry.start.x} ${geometry.start.y}`,
          `C ${geometry.control1.x} ${geometry.control1.y}`,
          `${geometry.control2.x} ${geometry.control2.y}`,
          `${geometry.end.x} ${geometry.end.y}`
        ].join(" ");
        const arrowPath = getArrowPath(
          geometry.end,
          geometry.control2,
          Math.max(8, design.width * 3.2)
        );

        const beginControlDrag = (
          event: ReactPointerEvent<SVGCircleElement>,
          control: ControlDrag["control"]
        ) => {
          event.preventDefault();
          event.stopPropagation();
          event.currentTarget.ownerSVGElement?.setPointerCapture(
            event.pointerId
          );
          dragRef.current = {
            roadmap,
            control,
            pointerId: event.pointerId
          };
        };

        return (
          <g key={roadmap.id}>
            {design.glow && (
              <path
                d={path}
                fill="none"
                stroke={palette.stroke}
                strokeWidth={design.width * 3}
                strokeOpacity=".2"
                strokeLinecap="round"
                className={styles.glow}
                pointerEvents="none"
              />
            )}
            {design.double && (
              <path
                d={path}
                fill="none"
                stroke={palette.surface}
                strokeWidth={design.width + 4}
                strokeLinecap="round"
                pointerEvents="none"
              />
            )}
            {design.id === "soft" && (
              <path
                d={path}
                fill="none"
                stroke={palette.stroke}
                strokeWidth={design.width * 2}
                strokeOpacity=".2"
                strokeLinecap="round"
                pointerEvents="none"
              />
            )}
            <path
              d={path}
              fill="none"
              stroke={palette.stroke}
              strokeWidth={design.width}
              strokeDasharray={design.dashArray}
              strokeLinecap={design.id === "dotted" ? "round" : "round"}
              className={selected ? styles.selectedPath : styles.path}
              pointerEvents={canEdit ? "stroke" : "none"}
              onPointerDown={(event) => {
                if (!canEdit) return;
                event.stopPropagation();
                onSelect(roadmap.id);
              }}
            />
            {design.arrow && (
              <path
                d={arrowPath}
                fill={palette.stroke}
                pointerEvents="none"
              />
            )}
            {selected && (
              <g className={styles.handles}>
                <path
                  d={`M ${geometry.start.x} ${geometry.start.y} L ${geometry.control1.x} ${geometry.control1.y}`}
                  className={styles.handleLine}
                />
                <path
                  d={`M ${geometry.end.x} ${geometry.end.y} L ${geometry.control2.x} ${geometry.control2.y}`}
                  className={styles.handleLine}
                />
                <circle
                  cx={geometry.control1.x}
                  cy={geometry.control1.y}
                  r="7"
                  className={styles.handle}
                  onPointerDown={(event) => beginControlDrag(event, "control1")}
                />
                <circle
                  cx={geometry.control2.x}
                  cy={geometry.control2.y}
                  r="7"
                  className={styles.handle}
                  onPointerDown={(event) => beginControlDrag(event, "control2")}
                />
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}
