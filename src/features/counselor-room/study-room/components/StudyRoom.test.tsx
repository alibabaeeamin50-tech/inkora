// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const testData = vi.hoisted(() => ({
  queryIndex: 0,
  columns: [] as Array<Record<string, unknown>>,
  rows: [] as Array<Record<string, unknown>>,
  cells: [] as Array<Record<string, unknown>>,
  syncOnlineStudyPlan: vi.fn(),
  getRecoverableStudySession: vi.fn(),
  startStudySession: vi.fn(),
  saveStudySessionProgress: vi.fn(),
  getStudyRoomBackground: vi.fn()
}));

vi.mock("dexie-react-hooks", () => ({
  useLiveQuery: () => {
    const index = testData.queryIndex++ % 3;
    return [testData.columns, testData.rows, testData.cells][index];
  }
}));

vi.mock("../../weekly-planner/services/onlineStudyPlanService", () => ({
  syncOnlineStudyPlan: testData.syncOnlineStudyPlan
}));

vi.mock("../services/studyRoomService", () => ({
  getRecoverableStudySession: testData.getRecoverableStudySession,
  startStudySession: testData.startStudySession,
  saveStudySessionProgress: testData.saveStudySessionProgress
}));

vi.mock("../services/studyRoomStorage", () => ({
  clearStudyRoomBackground: vi.fn(),
  getStudyRoomBackground: testData.getStudyRoomBackground,
  saveStudyRoomBackground: vi.fn()
}));

import { StudyRoom } from "./StudyRoom";

describe("StudyRoom", () => {
  beforeEach(() => {
    testData.queryIndex = 0;
    testData.columns = [{
      id: "day",
      planId: "plan",
      title: "شنبه",
      position: 0,
      isoDate: new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Tehran",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
      }).format(new Date()),
      createdAt: 0,
      updatedAt: 0
    }];
    testData.rows = [{
      id: "slot",
      planId: "plan",
      title: "۱۱:۰۰ تا ۱۲:۰۰",
      position: 0,
      createdAt: 0,
      updatedAt: 0
    }];
    testData.cells = [{
      id: "task",
      planId: "plan",
      columnId: "day",
      rowId: "slot",
      title: "مطالعهٔ زیست",
      description: "",
      isTask: true,
      isCompleted: false,
      isLocked: false,
      highlight: "",
      actualStudySeconds: 0,
      createdAt: 0,
      updatedAt: 0
    }];
    testData.syncOnlineStudyPlan.mockResolvedValue({
      id: "plan",
      weekId: "week",
      weekStartIso: "2027-01-02",
      weekEndIso: "2027-01-08",
      persianWeekLabel: "هفته",
      advisorProfileId: "advisor",
      studentProfileId: "student",
      createdAt: 0,
      updatedAt: 0
    });
    testData.getRecoverableStudySession.mockResolvedValue(undefined);
    testData.startStudySession.mockResolvedValue({
      id: "session",
      studentProfileId: "student",
      cellId: "task",
      mode: "pomodoro45",
      plannedSeconds: 45 * 60,
      elapsedSeconds: 0,
      status: "active",
      createdAt: Date.now(),
      updatedAt: Date.now()
    });
    testData.saveStudySessionProgress.mockResolvedValue({});
    testData.getStudyRoomBackground.mockResolvedValue(undefined);
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("starts a selected weekly task in the requested 45-minute Pomodoro mode", async () => {
    render(
      <StudyRoom
        student={{
          id: "student",
          name: "محصل",
          code: "123456ABCD",
          canonicalCode: "123456ABCD",
          role: "student",
          createdAt: 0
        }}
        onlineLinkId="link"
        advisorProfileId="advisor"
      />
    );

    await screen.findByRole("heading", { name: "مطالعهٔ زیست" });
    fireEvent.click(screen.getByRole("button", { name: "پومودورو ۴۵" }));
    fireEvent.click(screen.getByRole("button", { name: "شروع مطالعه" }));

    await waitFor(() => expect(testData.startStudySession).toHaveBeenCalledWith(
      expect.objectContaining({
        onlineLinkId: "link",
        cellId: "task",
        mode: "pomodoro45",
        plannedSeconds: 45 * 60
      })
    ));
    expect(await screen.findByText("در حال مطالعه")).toBeTruthy();
  });
});
