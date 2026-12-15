import { describe, expect, it } from "vitest";

import type { DocumentModel } from "../models/document.types";

import {
  connectDocumentElements,
  createRandomElementLinkCode,
  disconnectDocumentElements,
  ensureElementLinkCodes
} from "./elementLinkService";

function createDocument(): DocumentModel {
  return {
    id: "document-1",
    kind: "note",
    title: "Test",
    pages: [
      {
        id: "page-1",
        pageNumber: 1,
        background: { type: "plain", color: "#fff" },
        elements: [
          {
            id: "first",
            type: "icon",
            iconName: "star",
            color: "#000",
            position: { x: 0, y: 0 },
            size: { width: 20, height: 20 },
            rotation: 0,
            zIndex: 1
          }
        ]
      },
      {
        id: "page-2",
        pageNumber: 2,
        background: { type: "plain", color: "#fff" },
        elements: [
          {
            id: "second",
            type: "text",
            text: "Target",
            color: "#000",
            fontSize: 16,
            fontFamily: "Vazirmatn",
            align: "right",
            position: { x: 0, y: 0 },
            size: { width: 100, height: 40 },
            rotation: 0,
            zIndex: 1
          }
        ]
      }
    ],
    createdAt: 0,
    updatedAt: 0,
    schemaVersion: 1
  };
}

describe("element links", () => {
  it("generates unique random numeric codes with exactly ten digits", () => {
    const first = createRandomElementLinkCode(new Set());
    const second = createRandomElementLinkCode(new Set([first]));

    expect(first).toMatch(/^[1-9]\d{9}$/);
    expect(second).toMatch(/^[1-9]\d{9}$/);
    expect(second).not.toBe(first);
  });

  it("backfills link codes on every page and preserves existing valid codes", () => {
    const document = createDocument();
    document.pages[0].elements[0].linkCode = "1234567890";

    const updated = ensureElementLinkCodes(document);
    const elements = updated.pages.flatMap((page) => page.elements);
    const codes = elements.map((element) => element.linkCode);

    expect(codes[0]).toBe("1234567890");
    expect(codes[1]).toMatch(/^[1-9]\d{9}$/);
    expect(new Set(codes).size).toBe(2);
  });

  it("connects and disconnects elements across pages bidirectionally", () => {
    const document = ensureElementLinkCodes(createDocument());
    const linked = connectDocumentElements(document, "first", "second");
    const first = linked.pages[0].elements[0];
    const second = linked.pages[1].elements[0];

    expect(first.linkedElementIds).toEqual(["second"]);
    expect(second.linkedElementIds).toEqual(["first"]);

    const unlinked = disconnectDocumentElements(
      linked,
      "first",
      "second"
    );

    expect(unlinked.pages[0].elements[0].linkedElementIds).toEqual([]);
    expect(unlinked.pages[1].elements[0].linkedElementIds).toEqual([]);
  });
});
