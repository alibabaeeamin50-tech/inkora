// @vitest-environment jsdom

import { useState } from "react";

import {
  afterEach,
  describe,
  expect,
  it
} from "vitest";

import {
  cleanup,
  fireEvent,
  render,
  screen
} from "@testing-library/react";

import type {
  TaskListElement
} from "../../documents/models/element.types";

import { TaskListCard } from "./TaskListCard";

afterEach(cleanup);

function TestTaskList() {
  const [element, setElement] = useState<TaskListElement>({
    id: "list",
    type: "task-list",
    position: { x: 0, y: 0 },
    size: { width: 320, height: 200 },
    rotation: 0,
    zIndex: 1,
    title: "کارهای امروز",
    tasks: [
      {
        id: "task",
        text: "مرور یادداشت",
        completed: false
      }
    ]
  });

  return (
    <TaskListCard
      element={element}
      pageId="page"
      pageWidth={794}
      pageHeight={1123}
      activeTool="ballpoint"
      onMove={() => {}}
      onUpdate={(_pageId, _elementId, changes) =>
        setElement((current) => ({
          ...current,
          ...changes
        }))
      }
    />
  );
}

describe("TaskListCard", () => {
  it("updates completion state and progress", () => {
    render(<TestTaskList />);

    expect(
      screen.getByRole("progressbar", {
        name: "پیشرفت تسک‌ها"
      }).getAttribute("aria-valuenow")
    ).toBe("0");

    fireEvent.click(
      screen.getByRole("checkbox", {
        name: "انجام تسک 1"
      })
    );

    expect(
      screen.getByRole("progressbar", {
        name: "پیشرفت تسک‌ها"
      }).getAttribute("aria-valuenow")
    ).toBe("100");
  });

  it("offers twenty designs and fifty colors for the task card", () => {
    const { container } = render(<TestTaskList />);
    const card = container.querySelector("section");

    expect(card?.getAttribute("data-tool")).toBe("ballpoint");

    fireEvent.click(
      screen.getByRole("button", {
        name: "تغییر رنگ و طرح فهرست"
      })
    );

    expect(
      container.querySelectorAll("button[aria-pressed]")
    ).toHaveLength(70);

    fireEvent.click(
      screen.getByRole("button", { name: "شیشه‌ای" })
    );
    fireEvent.click(
      screen.getByRole("button", { name: "آبی عمیق" })
    );

    expect(card?.getAttribute("data-design")).toBe("glass");
    expect(card?.getAttribute("data-color")).toBe("blue-deep");
  });
});
