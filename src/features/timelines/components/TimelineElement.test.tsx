// @vitest-environment jsdom

import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { addTimelineEntry, createTimeline } from "../services/timelineUtils";
import { TimelineElement } from "./TimelineElement";

describe("TimelineElement alignment", () => {
  it("renders nested events on the same vertical timeline rail", () => {
    const timeline = createTimeline(
      "پروژه",
      { title: "شروع", phase: "", date: "", status: "in-progress" },
      "classic",
      "violet"
    );
    const root = timeline.entries[0];
    if (!root) throw new Error("Expected an initial event");

    const withBranch = addTimelineEntry(timeline, root.id, "شاخه اول");
    const branch = withBranch.entries[1];
    if (!branch) throw new Error("Expected a branch");
    const nested = addTimelineEntry(withBranch, branch.id, "شاخه دوم");

    const { container } = render(
      <TimelineElement
        element={nested}
        pageId="page-1"
        pageWidth={794}
        pageHeight={1123}
        getPageRect={() => null}
        onUpdate={vi.fn()}
        onMove={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    const list = container.querySelector("[data-timeline-list]");
    const rows = container.querySelectorAll("[data-timeline-row]");

    expect(rows).toHaveLength(3);
    expect([...rows].every((row) => row.parentElement === list)).toBe(true);
  });
});
