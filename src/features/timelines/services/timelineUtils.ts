import { nanoid } from "nanoid";

import type {
  TimelineElement,
  TimelineEntry,
  TimelineStatus
} from "../models/timeline.types";

export const MAX_TIMELINE_ENTRIES = 200;

const EVENT_HEIGHT = 116;
const BRANCH_EVENT_HEIGHT = 96;
const EVENT_GAP = 22;

function getChildrenMap(
  entries: TimelineEntry[]
): Map<string, TimelineEntry[]> {
  const result = new Map<string, TimelineEntry[]>();

  for (const entry of entries) {
    if (!entry.parentId) continue;

    const children = result.get(entry.parentId) ?? [];
    children.push(entry);
    result.set(entry.parentId, children);
  }

  return result;
}

export function fitTimeline(
  timeline: TimelineElement
): TimelineElement {
  const height = timeline.entries.reduce(
    (total, entry, index) =>
      total +
      (index === 0 ? 0 : EVENT_GAP) +
      (entry.parentId ? BRANCH_EVENT_HEIGHT : EVENT_HEIGHT),
    86
  );

  return {
    ...timeline,
    size: {
      width: 590,
      height: Math.max(220, height)
    }
  };
}

export function createTimeline(
  title: string,
  firstEntry: Pick<
    TimelineEntry,
    "title" | "phase" | "date" | "status"
  >,
  designId: TimelineElement["designId"],
  colorId: TimelineElement["colorId"]
): TimelineElement {
  return fitTimeline({
    id: nanoid(),
    type: "timeline",
    title,
    designId,
    colorId,
    entries: [{
      id: nanoid(),
      ...firstEntry
    }],
    position: { x: 70, y: 120 },
    size: { width: 590, height: 220 },
    rotation: 0,
    zIndex: 1
  });
}

export function addTimelineEntry(
  timeline: TimelineElement,
  parentId?: string,
  title = "مرحله جدید",
  phase = "",
  date = "",
  status: TimelineStatus = "upcoming"
): TimelineElement {
  if (
    timeline.entries.length >= MAX_TIMELINE_ENTRIES ||
    (parentId &&
      !timeline.entries.some((entry) => entry.id === parentId))
  ) {
    return timeline;
  }

  return fitTimeline({
    ...timeline,
    entries: [
      ...timeline.entries,
      {
        id: nanoid(),
        parentId,
        title,
        phase,
        date,
        status
      }
    ]
  });
}

export function updateTimelineEntry(
  timeline: TimelineElement,
  entryId: string,
  changes: Partial<
    Pick<TimelineEntry, "title" | "phase" | "date" | "status">
  >
): TimelineElement {
  const entries = timeline.entries.map((entry) =>
    entry.id === entryId
      ? { ...entry, ...changes }
      : entry
  );

  return entries.every(
    (entry, index) => entry === timeline.entries[index]
  )
    ? timeline
    : fitTimeline({ ...timeline, entries });
}

export function removeTimelineSubtree(
  timeline: TimelineElement,
  entryId: string
): TimelineElement {
  if (!timeline.entries.some((entry) => entry.id === entryId)) {
    return timeline;
  }

  const children = getChildrenMap(timeline.entries);
  const removedIds = new Set<string>();

  const collect = (id: string) => {
    if (removedIds.has(id)) return;
    removedIds.add(id);

    for (const child of children.get(id) ?? []) {
      collect(child.id);
    }
  };

  collect(entryId);

  return fitTimeline({
    ...timeline,
    entries: timeline.entries.filter(
      (entry) => !removedIds.has(entry.id)
    )
  });
}

export function getTimelineRoots(
  entries: TimelineEntry[]
): TimelineEntry[] {
  const ids = new Set(entries.map((entry) => entry.id));
  return entries.filter(
    (entry) => !entry.parentId || !ids.has(entry.parentId)
  );
}

export function getTimelineChildren(
  entries: TimelineEntry[],
  parentId: string
): TimelineEntry[] {
  return entries.filter((entry) => entry.parentId === parentId);
}
