import { nanoid } from "nanoid";

import type {
  DocumentElement
} from "../../documents/models/element.types";
import type { RoadmapElement } from "../models/roadmap.types";
import {
  getRoadmapDefaults,
  getRoadmapGeometry,
  refreshRoadmapBounds
} from "./roadmapGeometry";

export function createRoadmap(
  elements: DocumentElement[],
  sourceElementId: string,
  targetElementId: string,
  designId: RoadmapElement["designId"],
  colorId: RoadmapElement["colorId"],
  controls?: Pick<RoadmapElement, "control1" | "control2">
): RoadmapElement {
  const source = elements.find((element) => element.id === sourceElementId);
  const target = elements.find((element) => element.id === targetElementId);
  if (
    sourceElementId === targetElementId ||
    !source ||
    !target ||
    source.type === "roadmap" ||
    target.type === "roadmap"
  ) {
    throw new Error("دو جزء متفاوت برای اتصال انتخاب کن.");
  }

  const roadmap: RoadmapElement = {
    id: nanoid(),
    type: "roadmap",
    sourceElementId,
    targetElementId,
    designId,
    colorId,
    zIndex: Math.max(0, ...elements.map((element) => element.zIndex)) + 1,
    ...getRoadmapDefaults(),
    ...controls
  };
  const geometry = getRoadmapGeometry(roadmap, [...elements, roadmap]);
  if (!geometry) {
    throw new Error("ساخت مسیر نقشه راه ناموفق بود.");
  }
  if (Math.hypot(
    geometry.end.x - geometry.start.x,
    geometry.end.y - geometry.start.y
  ) < 1) {
    throw new Error("اجزای هم‌مکان هستند؛ ابتدا آنها را از هم جدا کن.");
  }

  const updated = refreshRoadmapBounds([...elements, roadmap]).find(
    (element): element is RoadmapElement => element.id === roadmap.id
  );
  if (!updated) {
    throw new Error("ساخت مسیر نقشه راه ناموفق بود.");
  }
  return updated;
}
