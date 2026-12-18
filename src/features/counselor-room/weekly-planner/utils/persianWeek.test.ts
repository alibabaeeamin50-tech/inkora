import { describe, expect, it } from "vitest";

import { getPersianWeekInfo, getSaturdayStart } from "./persianWeek";

describe("Persian weekly calendar", () => {
  it("starts a Saturday and includes exactly seven consecutive days", () => {
    const start = getSaturdayStart("2026-12-17");
    const week = getPersianWeekInfo(start);

    expect(week.days).toHaveLength(7);
    expect(week.weekId).toBe(week.weekStartIso);
    expect(week.weekStartIso).toBe("2026-12-12");
    expect(week.weekEndIso).toBe("2026-12-18");
  });

  it("moves by full weeks without changing the Saturday boundary", () => {
    const next = getPersianWeekInfo("2026-12-17", 1);
    const previous = getPersianWeekInfo("2026-12-17", -1);

    expect(next.weekStartIso).toBe("2026-12-19");
    expect(previous.weekStartIso).toBe("2026-12-05");
  });
});
