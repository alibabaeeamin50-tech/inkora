import { describe, expect, it } from "vitest";

import type { DocumentModel } from "../models/document.types";
import {
  mergeDocuments,
  normalizeDocumentForMerge
} from "./documentMergeService";

function createDocument(
  firstText: string,
  secondText: string
): DocumentModel {
  return {
    id: "document",
    kind: "note",
    title: "Shared note",
    createdAt: 1,
    updatedAt: 1,
    schemaVersion: 1,
    collaboration: {
      lineageId: "lineage",
      revisionId: "base-revision"
    },
    pages: [
      {
        id: "page",
        pageNumber: 1,
        background: { type: "plain", color: "#fff" },
        elements: [
          {
            id: "first",
            type: "text",
            text: firstText,
            color: "#111",
            fontSize: 16,
            fontFamily: "sans-serif",
            align: "left",
            position: { x: 0, y: 0 },
            size: { width: 100, height: 40 },
            rotation: 0,
            zIndex: 1
          },
          {
            id: "second",
            type: "text",
            text: secondText,
            color: "#111",
            fontSize: 16,
            fontFamily: "sans-serif",
            align: "left",
            position: { x: 0, y: 50 },
            size: { width: 100, height: 40 },
            rotation: 0,
            zIndex: 2
          }
        ]
      }
    ]
  };
}

function returnedBranch(
  document: DocumentModel
): DocumentModel {
  return {
    ...document,
    collaboration: {
      lineageId: "lineage",
      revisionId: "friend-revision",
      baseRevisionId: "base-revision"
    }
  };
}

describe("document merge", () => {
  it("automatically combines edits to different elements", () => {
    const base = createDocument("Original one", "Original two");
    const local = createDocument("Local edit", "Original two");
    const remote = returnedBranch(createDocument("Original one", "Friend edit"));

    const result = mergeDocuments(base, local, remote);

    expect(result.conflicts).toHaveLength(0);
    expect(result.document.pages[0].elements.map((element) =>
      element.type === "text" ? element.text : ""
    )).toEqual(["Local edit", "Friend edit"]);
    expect(result.summary.elementsUpdated).toBe(1);
  });

  it("reports simultaneous edits and applies the selected side", () => {
    const base = createDocument("Original", "Unchanged");
    const local = createDocument("My version", "Unchanged");
    const remote = returnedBranch(createDocument("Friend version", "Unchanged"));
    const conflictId = "element:page:first";

    const unresolved = mergeDocuments(base, local, remote);
    expect(unresolved.conflicts.map(({ id }) => id)).toContain(conflictId);

    const resolved = mergeDocuments(base, local, remote, {
      [conflictId]: "remote"
    });
    expect(resolved.document.pages[0].elements[0]).toMatchObject({
      id: "first",
      text: "Friend version"
    });
  });

  it("treats a delete-versus-edit as a conflict", () => {
    const base = createDocument("Original", "Keep");
    const local = createDocument("Original", "Keep");
    local.pages[0].elements = local.pages[0].elements.filter(
      (element) => element.id !== "second"
    );
    const remote = returnedBranch(createDocument("Original", "Edited remotely"));
    const conflictId = "element:page:second";

    const localChoice = mergeDocuments(base, local, remote, {
      [conflictId]: "local"
    });
    const remoteChoice = mergeDocuments(base, local, remote, {
      [conflictId]: "remote"
    });

    expect(localChoice.document.pages[0].elements).toHaveLength(1);
    expect(remoteChoice.document.pages[0].elements[1]).toMatchObject({
      id: "second",
      text: "Edited remotely"
    });
    expect(remoteChoice.conflicts.map(({ id }) => id)).toContain(conflictId);
  });

  it("normalizes imported attachment IDs to their shared archive IDs", () => {
    const imported = createDocument("Text", "Other");
    imported.pages[0].elements[0] = {
      ...imported.pages[0].elements[0],
      type: "media",
      mediaType: "image",
      attachmentId: "local-attachment"
    };
    imported.collaboration!.attachmentAliases = {
      "local-attachment": "shared-attachment"
    };

    expect(
      normalizeDocumentForMerge(imported).pages[0].elements[0]
    ).toMatchObject({
      type: "media",
      attachmentId: "shared-attachment"
    });
  });
});
