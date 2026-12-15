import { describe, expect, it } from "vitest";

import {
  addWeeklyTimeColumn,
  addTableRow,
  clampTableDimensions,
  createTableElement,
  createWeeklyTimeRange
} from "./tableUtils";

describe("tableUtils", () => {
  it("creates planner tables with a header and checkable task rows", () => {
    const table = createTableElement(
      1,
      3,
      "classic",
      "violet",
      true
    );

    expect(table.isPlanner).toBe(true);
    expect(table.rows).toHaveLength(2);
    expect(table.rows[0][0].value).toBe("تسک");
    expect(table.rows[1][0].value).not.toBe("");
    expect(table.rows[1][0].checked).toBeUndefined();
  });

  it("keeps planner dimensions within supported bounds", () => {
    expect(clampTableDimensions(120, 40)).toEqual({
      rows: 100,
      columns: 30
    });
  });

  it("creates weekly planners with editable time ranges and weekday headers", () => {
    const table = createTableElement(
      3,
      7,
      "striped",
      "mint",
      false,
      true
    );

    expect(table.isWeeklyPlanner).toBe(true);
    expect(table.isPlanner).toBe(false);
    expect(table.rows).toHaveLength(3);
    expect(table.hasTimeColumn).toBe(true);
    expect(table.rows[0][0].value).toBe("بازه زمانی");
    expect(table.rows[0].slice(1).map((cell) => cell.value)).toEqual([
      "شنبه",
      "یکشنبه",
      "دوشنبه",
      "سه‌شنبه",
      "چهارشنبه",
      "پنجشنبه",
      "جمعه"
    ]);
    expect(table.rows[1][0].startTime).toBe("08:00");
    expect(table.rows[1][0].endTime).toBe("09:00");
  });

  it("adds a dedicated time column to existing weekly planner rows", () => {
    const oldRows = [
      [{ id: "saturday", value: "شنبه" }],
      [{ id: "task", value: "مطالعه" }]
    ];

    const migratedRows = addWeeklyTimeColumn(oldRows);

    expect(migratedRows[0].map((cell) => cell.value)).toEqual([
      "بازه زمانی",
      "شنبه"
    ]);
    expect(migratedRows[1][0]).toMatchObject({
      startTime: "08:00",
      endTime: "09:00"
    });
    expect(migratedRows[1][1]).toEqual(oldRows[1][0]);
  });

  it("creates hourly time ranges for additional task rows", () => {
    expect(createWeeklyTimeRange(1)).toEqual({
      startTime: "09:00",
      endTime: "10:00"
    });

    const table = createTableElement(
      2,
      7,
      "striped",
      "mint",
      false,
      true
    );
    const rows = addTableRow(table.rows, true, true);

    expect(rows[2][0]).toMatchObject({
      startTime: "09:00",
      endTime: "10:00"
    });
  });
});
