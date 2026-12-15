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

import { TextCardCreatorDialog } from "./TextCardCreatorDialog";

afterEach(cleanup);

describe("TextCardCreatorDialog", () => {
  it("creates a card with the chosen page, template and transparent background", () => {
    const onCreate = vi.fn();
    const onClose = vi.fn();

    render(
      <TextCardCreatorDialog
        pages={[
          { id: "page-1", pageNumber: 1 },
          { id: "page-2", pageNumber: 2 }
        ]}
        onCreate={onCreate}
        onClose={onClose}
      />
    );

    expect(
      screen.getAllByRole("button").filter(
        (button) => button.hasAttribute("aria-pressed")
      )
    ).toHaveLength(21);

    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: "page-2" }
    });
    fireEvent.click(screen.getByRole("button", { name: "مینیمال" }));
    fireEvent.click(screen.getByRole("button", { name: "شفاف" }));
    fireEvent.click(screen.getByRole("button", { name: "افزودن کادر" }));

    expect(onCreate).toHaveBeenCalledOnce();
    expect(onCreate).toHaveBeenCalledWith(
      "page-2",
      expect.objectContaining({
        type: "text-card",
        templateId: "minimal",
        colorId: "transparent"
      })
    );
    expect(onClose).toHaveBeenCalledOnce();
  });
});
