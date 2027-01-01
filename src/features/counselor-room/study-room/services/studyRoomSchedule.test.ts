import { describe, expect, it } from "vitest";

import type { PlanCellRecord, PlanColumnRecord, PlanRowRecord } from "../../../storage/models/storage.types";
import {
  buildScheduledStudyTasks,
  findCurrentStudyTask,
  getScheduledTaskSeconds,
  parseStudyTimeRange
} from "./studyRoomSchedule";

const column: PlanColumnRecord = {
  id: "saturday",
  planId: "plan",
  title: "شنبه",
  position: 0,
  isoDate: "2027-01-02",
  createdAt: 0,
  updatedAt: 0
};

const row: PlanRowRecord = {
  id: "eleven",
  planId: "plan",
  title: "۱۱:۰۰ تا ۱۲:۰۰",
  position: 0,
  createdAt: 0,
  updatedAt: 0
};

const task: PlanCellRecord = {
  id: "biology",
  planId: "plan",
  columnId: column.id,
  rowId: row.id,
  title: "زیست‌شناسی",
  description: "",
  isTask: true,
  isCompleted: false,
  isLocked: false,
  highlight: "",
  actualStudySeconds: 0,
  createdAt: 0,
  updatedAt: 0
};

describe("study room schedule matching", () => {
  it("parses Persian and English digits in weekly time ranges", () => {
    expect(parseStudyTimeRange("۱۱:۰۰ تا ۱۲:۰۰")).toEqual({
      startMinute: 660,
      endMinute: 720
    });
    expect(parseStudyTimeRange("8 - 10")).toEqual({
      startMinute: 480,
      endMinute: 600
    });
    expect(parseStudyTimeRange("صبح")).toBeNull();
  });

  it("selects the current day task and counts down only to the scheduled end", () => {
    const tasks = buildScheduledStudyTasks([task], [column], [row]);
    const now = new Date("2027-01-02T07:45:00.000Z");

    expect(findCurrentStudyTask(tasks, now)?.cell.id).toBe(task.id);
    expect(getScheduledTaskSeconds(tasks[0], now)).toBe(45 * 60);
    expect(findCurrentStudyTask(tasks, new Date("2027-01-02T09:00:00.000Z"))).toBeUndefined();
  });

  it("ignores locked cells and non-task schedule entries", () => {
    const locked = { ...task, id: "locked", isLocked: true };
    const note = { ...task, id: "note", isTask: false };
    expect(buildScheduledStudyTasks([locked, note], [column], [row])).toEqual([]);
  });
});
