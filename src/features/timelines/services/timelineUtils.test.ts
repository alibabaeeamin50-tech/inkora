import { describe, expect, it } from "vitest";

import {
  TIMELINE_DESIGNS,
  TIMELINE_PALETTES
} from "../constants/timelineStyles";
import {
  addTimelineEntry,
  createTimeline,
  fitTimeline,
  removeTimelineSubtree
} from "./timelineUtils";

describe("timelineUtils", () => {
  it("provides exactly 20 designs and 30 distinct color palettes", () => {
    expect(TIMELINE_DESIGNS).toHaveLength(20);
    expect(TIMELINE_PALETTES).toHaveLength(30);
    expect(new Set(TIMELINE_PALETTES.map((palette) => palette.id)).size).toBe(30);
  });

  it("adds branches and expands the timeline to fit nested events", () => {
    const timeline = createTimeline(
      "پروژه",
      {
        title: "شروع",
        phase: "",
        date: "",
        status: "in-progress"
      },
      "classic",
      "violet"
    );
    const root = timeline.entries[0];
    if (!root) throw new Error("Expected an initial event");

    const withBranch = addTimelineEntry(timeline, root.id, "زیرمرحله");
    const branch = withBranch.entries[1];
    if (!branch) throw new Error("Expected a branch");

    const nested = addTimelineEntry(withBranch, branch.id, "مرحله تو در تو");
    expect(nested.entries).toHaveLength(3);
    expect(nested.entries[2]?.parentId).toBe(branch.id);
    expect(nested.size.width).toBe(timeline.size.width);
    expect(nested.size.height).toBeGreaterThan(timeline.size.height);
  });

  it("deletes an event together with all of its descendants", () => {
    const timeline = createTimeline(
      "پروژه",
      { title: "شروع", phase: "", date: "", status: "upcoming" },
      "soft",
      "mint"
    );
    const root = timeline.entries[0];
    if (!root) throw new Error("Expected an initial event");
    const withBranch = addTimelineEntry(timeline, root.id);
    const branch = withBranch.entries[1];
    if (!branch) throw new Error("Expected a branch");
    const nested = addTimelineEntry(withBranch, branch.id);

    expect(removeTimelineSubtree(nested, root.id).entries).toEqual([]);
    expect(fitTimeline(nested).size.height).toBeGreaterThan(0);
  });
});
