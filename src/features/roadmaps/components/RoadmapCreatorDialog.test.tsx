// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

import type { DocumentPage } from "../../documents/models/document.types";
import type { IconElement } from "../../documents/models/element.types";
import { RoadmapCreatorDialog } from "./RoadmapCreatorDialog";

afterEach(cleanup);

function makeIcon(id: string): IconElement {
  return {
    id,
    type: "icon",
    iconName: "star",
    color: "#695CFA",
    position: { x: 30, y: 30 },
    size: { width: 40, height: 40 },
    rotation: 0,
    zIndex: 1
  };
}

describe("RoadmapCreatorDialog", () => {
  it("uses the selected component as the route source", () => {
    const firstPage: DocumentPage = {
      id: "page-1",
      pageNumber: 1,
      background: { type: "plain", color: "#fff" },
      elements: [
        makeIcon("first-source"),
        makeIcon("first-target")
      ]
    };
    const selectedPage: DocumentPage = {
      id: "page-2",
      pageNumber: 2,
      background: { type: "plain", color: "#fff" },
      elements: [
        makeIcon("selected-source"),
        makeIcon("selected-target")
      ]
    };

    render(
      <RoadmapCreatorDialog
        pages={[firstPage, selectedPage]}
        initialPageId="page-2"
        initialSourceElementId="selected-source"
        onClose={vi.fn()}
        onCreate={vi.fn()}
      />
    );

    expect(
      (screen.getByLabelText("صفحه") as HTMLSelectElement).value
    ).toBe("page-2");
    expect(
      (screen.getByLabelText("از جزء") as HTMLSelectElement).value
    ).toBe("selected-source");
    expect(
      (screen.getByLabelText("به جزء") as HTMLSelectElement).value
    ).toBe("selected-target");
  });
});
