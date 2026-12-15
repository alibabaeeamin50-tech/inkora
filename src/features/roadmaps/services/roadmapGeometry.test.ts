import { describe, expect, it } from "vitest";

import type { DocumentElement } from "../../documents/models/element.types";
import {
  getRoadmapGeometry,
  refreshRoadmapBounds,
  setRoadmapControlPoint
} from "./roadmapGeometry";
import { createRoadmap } from "./createRoadmap";

function makeTextElement(
  id: string,
  x: number,
  y: number
): DocumentElement {
  return {
    id,
    type: "text",
    text: id,
    color: "#222",
    fontSize: 16,
    fontFamily: "sans-serif",
    align: "left",
    position: { x, y },
    size: { width: 100, height: 50 },
    rotation: 0,
    zIndex: 1
  };
}

describe("roadmap geometry", () => {
  it("anchors a curve to both elements and follows their movement", () => {
    const source = makeTextElement("source", 40, 100);
    const target = makeTextElement("target", 340, 100);
    const roadmap = createRoadmap(
      [source, target],
      source.id,
      target.id,
      "classic",
      "violet"
    );
    const initial = getRoadmapGeometry(roadmap, [source, target, roadmap]);

    expect(initial?.start).toEqual({ x: 140, y: 125 });
    expect(initial?.end).toEqual({ x: 340, y: 125 });

    const movedSource = { ...source, position: { x: 80, y: 180 } };
    const refreshed = refreshRoadmapBounds([
      movedSource,
      target,
      roadmap
    ]);
    const refreshedRoadmap = refreshed.find(
      (element) => element.type === "roadmap"
    );
    expect(refreshedRoadmap?.type).toBe("roadmap");
    if (refreshedRoadmap?.type !== "roadmap") return;

    const movedGeometry = getRoadmapGeometry(
      refreshedRoadmap,
      refreshed
    );
    expect(movedGeometry?.start).not.toEqual(initial?.start);
    expect(refreshedRoadmap.position).toEqual({
      x: movedGeometry?.bounds.x,
      y: movedGeometry?.bounds.y
    });
  });

  it("updates custom control handles without changing their endpoint attachments", () => {
    const source = makeTextElement("source", 20, 20);
    const target = makeTextElement("target", 400, 250);
    const roadmap = createRoadmap(
      [source, target],
      source.id,
      target.id,
      "glow",
      "mint"
    );
    const geometry = getRoadmapGeometry(roadmap, [source, target, roadmap]);
    expect(geometry).not.toBeNull();
    if (!geometry) return;

    const changes = setRoadmapControlPoint(
      geometry,
      "control1",
      { x: geometry.start.x + 40, y: geometry.start.y - 60 }
    );

    expect(changes.control1).not.toEqual(roadmap.control1);
    expect(roadmap.sourceElementId).toBe(source.id);
    expect(roadmap.targetElementId).toBe(target.id);
  });

  it("rejects endpoints at the same position instead of creating an invisible path", () => {
    const source = makeTextElement("source", 20, 20);
    const target = makeTextElement("target", 20, 20);

    expect(() =>
      createRoadmap(
        [source, target],
        source.id,
        target.id,
        "classic",
        "violet"
      )
    ).toThrow("اجزای هم‌مکان هستند");
  });
});
