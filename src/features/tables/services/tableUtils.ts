
import { nanoid } from "nanoid";

import type {
  TableCell,
  TableElement,
  TableDesignId,
  TableColorId
} from "../models/table.types";

export function clampTableDimensions(
  rows: number,
  columns: number
) {
  return {
    rows: Math.max(1, Math.min(100, Math.floor(rows))),
    columns: Math.max(1, Math.min(30, Math.floor(columns)))
  };
}

export function createTableRows(
  rowCount: number,
  columnCount: number
): TableCell[][] {
  const dimensions = clampTableDimensions(
    rowCount,
    columnCount
  );

  return Array.from(
    { length: dimensions.rows },
    () =>
      Array.from(
        { length: dimensions.columns },
        () => ({
          id: nanoid(),
          value: ""
        })
      )
  );
}

function formatClockTime(totalMinutes: number): string {
  const minutesInDay = 24 * 60;
  const normalizedMinutes =
    ((totalMinutes % minutesInDay) + minutesInDay) %
    minutesInDay;
  const hours = Math.floor(normalizedMinutes / 60);
  const minutes = normalizedMinutes % 60;

  return `${String(hours).padStart(2, "0")}:${String(
    minutes
  ).padStart(2, "0")}`;
}

export function createWeeklyTimeRange(
  taskIndex: number
): Pick<TableCell, "startTime" | "endTime"> {
  const startMinutes = 8 * 60 + taskIndex * 60;

  return {
    startTime: formatClockTime(startMinutes),
    endTime: formatClockTime(startMinutes + 60)
  };
}

export function addWeeklyTimeColumn(
  rows: TableCell[][]
): TableCell[][] {
  return rows.map((row, rowIndex) => {
    const timeCell: TableCell = {
      id: `time-${row[0]?.id ?? rowIndex}`,
      value: rowIndex === 0 ? "بازه زمانی" : "",
      ...(rowIndex > 0
        ? createWeeklyTimeRange(rowIndex - 1)
        : {})
    };

    return [timeCell, ...row];
  });
}

export function createTableElement(
  rowCount: number,
  columnCount: number,
  designId: TableDesignId,
  colorId: TableColorId,
  isPlanner = false,
  isWeeklyPlanner = false
): TableElement {
  const taskPlanner = isPlanner && !isWeeklyPlanner;
  const weeklyDayCount = isWeeklyPlanner
    ? Math.min(columnCount, 29)
    : columnCount;

  const dimensions = clampTableDimensions(
    taskPlanner || isWeeklyPlanner
      ? Math.max(2, rowCount)
      : rowCount,
    weeklyDayCount
  );

  const rows = createTableRows(
    dimensions.rows,
    dimensions.columns + (isWeeklyPlanner ? 1 : 0)
  );

  if (taskPlanner) {
    rows.forEach((row, rowIndex) => {
      row[0] = {
        ...row[0],
        value: rowIndex === 0
          ? "تسک"
          : `کار ${rowIndex.toLocaleString("fa-IR")}`
      };
    });
  }

  if (isWeeklyPlanner) {
    const weekdayNames = [
      "شنبه",
      "یکشنبه",
      "دوشنبه",
      "سه‌شنبه",
      "چهارشنبه",
      "پنجشنبه",
      "جمعه"
    ];

    rows[0][0] = {
      ...rows[0][0],
      value: "بازه زمانی"
    };

    rows[0].slice(1).forEach((cell, dayIndex) => {
      const columnIndex = dayIndex + 1;
      rows[0][columnIndex] = {
        ...cell,
        value:
          weekdayNames[dayIndex] ??
          `روز ${(
            dayIndex + 1
          ).toLocaleString("fa-IR")}`
      };
    });

    rows.slice(1).forEach((row, rowIndex) => {
      row[0] = {
        ...row[0],
        ...createWeeklyTimeRange(rowIndex)
      };
    });
  }

  return {
    id: nanoid(),
    type: "table",

    position: {
      x: 70,
      y: 150
    },

    size: {
      width: isWeeklyPlanner
        ? Math.max(620, 174 + dimensions.columns * 100)
        : 620,
      height: Math.max(
        150,
        isWeeklyPlanner
          ? 38 + dimensions.rows * 36
          : (taskPlanner ? 125 : 90) +
              dimensions.rows * 38
      )
    },

    rotation: 0,
    zIndex: 1,

    title: isWeeklyPlanner
      ? "برنامه‌ریزی هفتگی"
      : "جدول جدید",

    rows,

    designId,
    colorId,

    hasHeaderRow: true,
    isPlanner: taskPlanner,
    isWeeklyPlanner,
    hasTimeColumn: isWeeklyPlanner
  };
}

export function addTableRow(
  rows: TableCell[][],
  isWeeklyPlanner = false,
  hasHeaderRow = true
): TableCell[][] {
  const columnCount = rows[0]?.length ?? 1;
  const addedRow = createTableRows(1, columnCount)[0];

  if (isWeeklyPlanner && addedRow[0]) {
    const taskIndex = Math.max(
      0,
      rows.length - (hasHeaderRow ? 1 : 0)
    );
    Object.assign(
      addedRow[0],
      createWeeklyTimeRange(taskIndex)
    );
  }

  return [
    ...rows,
    addedRow
  ];
}

export function removeTableRow(
  rows: TableCell[][],
  rowIndex: number
): TableCell[][] {
  if (rows.length <= 1) return rows;

  return rows.filter(
    (_, index) => index !== rowIndex
  );
}

export function addTableColumn(
  rows: TableCell[][]
): TableCell[][] {
  return rows.map((row) => [
    ...row,
    {
      id: nanoid(),
      value: ""
    }
  ]);
}

export function removeTableColumn(
  rows: TableCell[][]
): TableCell[][] {
  if (!rows.length || rows[0].length <= 1) {
    return rows;
  }

  return rows.map((row) => row.slice(0, -1));
}
