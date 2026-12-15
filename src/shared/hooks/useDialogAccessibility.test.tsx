// @vitest-environment jsdom

import {
  afterEach,
  describe,
  expect,
  it,
  vi
} from "vitest";

import {
  cleanup,
  fireEvent,
  render,
  screen
} from "@testing-library/react";

import { useDialogAccessibility } from "./useDialogAccessibility";

afterEach(cleanup);

function TestDialog({
  onClose
}: {
  onClose: () => void;
}) {
  const dialogRef =
    useDialogAccessibility<HTMLDivElement>(true, onClose);

  return (
    <div ref={dialogRef} role="dialog">
      <button type="button">First action</button>
      <button type="button">Last action</button>
    </div>
  );
}

describe("useDialogAccessibility", () => {
  it("traps keyboard focus and closes on Escape", () => {
    const onClose = vi.fn();

    render(<TestDialog onClose={onClose} />);

    const firstAction = screen.getByRole("button", {
      name: "First action"
    });
    const lastAction = screen.getByRole("button", {
      name: "Last action"
    });

    expect(document.activeElement).toBe(firstAction);

    fireEvent.keyDown(document, {
      key: "Tab",
      shiftKey: true
    });

    expect(document.activeElement).toBe(lastAction);

    fireEvent.keyDown(document, {
      key: "Tab"
    });

    expect(document.activeElement).toBe(firstAction);

    fireEvent.keyDown(document, {
      key: "Escape"
    });

    expect(onClose).toHaveBeenCalledOnce();
  });

  it("restores focus to the element that opened the dialog", () => {
    const opener = document.createElement("button");
    document.body.append(opener);
    opener.focus();

    const { unmount } = render(
      <TestDialog onClose={vi.fn()} />
    );

    expect(document.activeElement).not.toBe(opener);

    unmount();

    expect(document.activeElement).toBe(opener);

    opener.remove();
  });
});
