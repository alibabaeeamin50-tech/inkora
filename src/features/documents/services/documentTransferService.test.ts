// @vitest-environment jsdom

import { describe, expect, it } from "vitest";

import type { DocumentModel } from "../models/document.types";
import type { MediaBlobRecord } from "../../storage/models/storage.types";

import {
  buildDocumentArchive,
  readDocumentArchive
} from "./documentTransferService";

function elementBase(id: string) {
  return {
    id,
    position: { x: 10, y: 20 },
    size: { width: 320, height: 240 },
    rotation: 0,
    zIndex: 1
  };
}

function createDocument(): DocumentModel {
  return {
    id: "original-document",
    kind: "note",
    title: "Transfer test",
    schemaVersion: 1,
    createdAt: 1,
    updatedAt: 2,
    source: {
      attachmentId: "original-attachment",
      fileName: "background.png",
      mimeType: "image/png",
      pageCount: 1
    },
    pages: [
      {
        id: "page-1",
        pageNumber: 1,
        background: {
          type: "image",
          color: "#fff",
          imageAttachmentId: "original-attachment"
        },
        elements: [
          {
            id: "media-1",
            linkCode: "1234567890",
            linkedElementIds: ["stroke-1"],
            type: "media",
            mediaType: "image",
            attachmentId: "original-attachment",
            title: "background.png",
            position: { x: 10, y: 20 },
            size: { width: 320, height: 240 },
            rotation: 0,
            zIndex: 1
          },
          {
            ...elementBase("stroke-1"),
            linkCode: "2345678901",
            linkedElementIds: ["media-1"],
            type: "stroke",
            points: [{ x: 10, y: 20, pressure: 0.5, time: 10 }],
            style: {
              color: "#222",
              width: 3,
              opacity: 0.8,
              smoothing: 0.5,
              thinning: 0.5,
              tool: "ballpoint"
            }
          },
          {
            ...elementBase("shape-1"),
            type: "shape",
            shapeKind: "gear-8",
            designId: "neon",
            fill: "transparent",
            stroke: "#222",
            strokeWidth: 2
          },
          {
            ...elementBase("line-1"),
            type: "line",
            start: { x: 0, y: 0 },
            end: { x: 100, y: 50 },
            color: "#222",
            width: 2,
            lineStyle: "dashed"
          },
          {
            ...elementBase("text-1"),
            type: "text",
            text: "Hello",
            color: "#111",
            fontSize: 20,
            fontFamily: "Vazirmatn",
            align: "right"
          },
          {
            ...elementBase("sticky-1"),
            type: "sticky-note",
            text: "Remember",
            background: "#ff0",
            color: "#111"
          },
          {
            ...elementBase("table-1"),
            type: "table",
            title: "Plan",
            rows: [[{ id: "cell-1", value: "Monday", checked: true }]],
            designId: "classic",
            colorId: "violet",
            hasHeaderRow: true,
            isPlanner: true
          },
          {
            ...elementBase("chart-1"),
            type: "chart",
            chartType: "grouped-bar",
            title: "Progress",
            data: [{ category: "Week 1", value: 4, value2: 7 }],
            series: [
              { key: "value", label: "شروع‌شده" },
              { key: "value2", label: "تکمیل‌شده" }
            ],
            designId: "soft",
            colorId: "ocean"
          },
          {
            ...elementBase("diagram-1"),
            type: "diagram",
            nodes: [{
              id: "node-1",
              label: "Root",
              position: { x: 10, y: 20 },
              collapsed: true
            }],
            edges: [],
            settings: {
              direction: "vertical",
              nodeWidth: 170,
              nodeHeight: 64,
              horizontalGap: 55,
              verticalGap: 90,
              lineWidth: 2,
              lineStyle: "solid",
              designId: "rounded",
              colorId: "violet"
            }
          },
          {
            ...elementBase("link-1"),
            type: "link",
            url: "https://example.com",
            title: "Reference"
          },
          {
            ...elementBase("tasks-1"),
            type: "task-list",
            title: "Tasks",
            designId: "soft",
            colorId: "violet-bright",
            tasks: [{
              id: "task-1",
              text: "Review",
              completed: false
            }]
          },
          {
            ...elementBase("card-1"),
            type: "text-card",
            content: "Important",
            templateId: "glass",
            colorId: "transparent",
            textColor: "#111"
          },
          {
            ...elementBase("timeline-1"),
            type: "timeline",
            title: "پروژه",
            designId: "soft",
            colorId: "ocean",
            entries: [
              {
                id: "timeline-entry-1",
                title: "شروع",
                phase: "برنامه‌ریزی",
                date: "2025-01-01",
                status: "completed"
              },
              {
                id: "timeline-entry-2",
                parentId: "timeline-entry-1",
                title: "زیرمرحله",
                phase: "",
                date: "",
                status: "upcoming"
              }
            ]
          },
          {
            ...elementBase("roadmap-1"),
            type: "roadmap",
            sourceElementId: "media-1",
            targetElementId: "stroke-1",
            control1: { x: 0.35, y: 0.22 },
            control2: { x: -0.35, y: 0.22 },
            designId: "glow",
            colorId: "mint"
          },
          {
            ...elementBase("icon-1"),
            type: "icon",
            iconName: "star",
            color: "#fc0",
            animation: "pulse"
          }
        ]
      }
    ]
  };
}

function createAttachment(): MediaBlobRecord {
  return {
    id: "original-attachment",
    documentId: "original-document",
    mimeType: "image/png",
    fileName: "background.png",
    blob: new Blob([new Uint8Array([1, 2, 3])], {
      type: "image/png"
    }),
    createdAt: 3
  };
}

async function createTransferFile(): Promise<File> {
  const archive = await buildDocumentArchive(
    createDocument(),
    [createAttachment()]
  );

  return new File([archive], "shared-note.inkora");
}

function createPptxDocument(): DocumentModel {
  return {
    id: "original-presentation",
    kind: "pptx",
    title: "Presentation",
    schemaVersion: 1,
    createdAt: 1,
    updatedAt: 2,
    source: {
      attachmentId: "presentation-attachment",
      fileName: "presentation.pptx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      pageCount: 2
    },
    pages: [
      {
        id: "slide-1",
        pageNumber: 1,
        pptxSlideIndex: 0,
        background: { type: "plain", color: "#fff" },
        elements: []
      },
      {
        id: "slide-2",
        pageNumber: 2,
        pptxSlideIndex: 1,
        background: { type: "plain", color: "#fff" },
        elements: []
      }
    ]
  };
}

function createPptxAttachment(): MediaBlobRecord {
  return {
    id: "presentation-attachment",
    documentId: "original-presentation",
    mimeType:
      "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    fileName: "presentation.pptx",
    blob: new Blob(["presentation"], {
      type:
        "application/vnd.openxmlformats-officedocument.presentationml.presentation"
    }),
    createdAt: 3
  };
}

describe("document transfer archive", () => {
  it("round-trips the document and remaps all attachment references", async () => {
    const file = await createTransferFile();
    const imported = await readDocumentArchive(file);
    const page = imported.document.pages[0];
    const media = page.elements[0];

    expect(imported.document.id).not.toBe("original-document");
    expect(imported.attachments).toHaveLength(1);
    expect(imported.attachments[0].documentId).toBe(imported.document.id);
    expect(imported.attachments[0].id).not.toBe("original-attachment");
    expect(imported.attachments[0].blob.type).toBe("image/png");
    expect(imported.attachments[0].blob.size).toBe(3);
    expect(imported.document.source?.attachmentId).toBe(
      imported.attachments[0].id
    );
    expect(page.background.imageAttachmentId).toBe(
      imported.attachments[0].id
    );
    expect(page.elements).toHaveLength(15);

    const diagram = page.elements.find(
      (element) => element.type === "diagram"
    );
    expect(diagram?.type === "diagram" && diagram.nodes[0]?.collapsed)
      .toBe(true);

    const shape = page.elements.find(
      (element) => element.type === "shape"
    );
    expect(shape).toMatchObject({
      type: "shape",
      shapeKind: "gear-8",
      designId: "neon"
    });

    const taskList = page.elements.find(
      (element) => element.type === "task-list"
    );
    expect(taskList?.type === "task-list" && taskList.colorId)
      .toBe("violet-bright");

    const chart = page.elements.find(
      (element) => element.type === "chart"
    );
    expect(chart?.type === "chart" && chart.chartType)
      .toBe("grouped-bar");
    expect(chart?.type === "chart" && chart.series?.[1]?.label)
      .toBe("تکمیل‌شده");

    const textCard = page.elements.find(
      (element) => element.type === "text-card"
    );
    expect(textCard?.type === "text-card" && textCard.content)
      .toBe("Important");

    const timeline = page.elements.find(
      (element) => element.type === "timeline"
    );
    expect(timeline?.type === "timeline" && timeline.entries[1]?.parentId)
      .toBe("timeline-entry-1");

    const roadmap = page.elements.find(
      (element) => element.type === "roadmap"
    );
    expect(roadmap).toMatchObject({
      type: "roadmap",
      sourceElementId: "media-1",
      targetElementId: "stroke-1",
      designId: "glow",
      colorId: "mint"
    });

    expect(media.type).toBe("media");

    if (media.type === "media") {
      expect(media.attachmentId).toBe(imported.attachments[0].id);
      expect(media.linkCode).toBe("1234567890");
      expect(media.linkedElementIds).toEqual(["stroke-1"]);
    }
  });

  it("preserves the presentation type and slide indexes", async () => {
    const archive = await buildDocumentArchive(
      createPptxDocument(),
      [createPptxAttachment()]
    );
    const imported = await readDocumentArchive(
      new File([archive], "presentation.inkora")
    );

    expect(imported.document.kind).toBe("pptx");
    expect(
      imported.document.pages.map((page) => page.pptxSlideIndex)
    ).toEqual([0, 1]);
  });

  it("creates a fresh document and attachment identity for each import", async () => {
    const file = await createTransferFile();
    const first = await readDocumentArchive(file);
    const second = await readDocumentArchive(file);

    expect(first.document.id).not.toBe(second.document.id);
    expect(first.attachments[0].id).not.toBe(second.attachments[0].id);
  });

  it("preserves a shared base and stable attachment identity for merge files", async () => {
    const baseDocument = createDocument();
    baseDocument.collaboration = {
      lineageId: "shared-lineage",
      revisionId: "base-revision"
    };

    const branchDocument = createDocument();
    branchDocument.id = "friend-document";
    branchDocument.collaboration = {
      lineageId: "shared-lineage",
      revisionId: "friend-revision",
      baseRevisionId: "base-revision"
    };

    const localAttachment = {
      ...createAttachment(),
      id: "friend-local-attachment",
      documentId: branchDocument.id
    };
    const archiveDocument: DocumentModel = {
      ...branchDocument,
      source: {
        ...branchDocument.source!,
        attachmentId: "shared-attachment"
      },
      pages: branchDocument.pages.map((page) => ({
        ...page,
        background: {
          ...page.background,
          imageAttachmentId: "shared-attachment"
        },
        elements: page.elements.map((element) =>
          element.type === "media"
            ? { ...element, attachmentId: "shared-attachment" }
            : element
        )
      }))
    };
    const archive = await buildDocumentArchive(
      branchDocument,
      [localAttachment],
      {
        archiveDocument,
        archiveAttachmentIds: new Map([
          [localAttachment.id, "shared-attachment"]
        ]),
        baseDocument
      }
    );

    const imported = await readDocumentArchive(
      new File([archive], "merge-update.inkora")
    );

    expect(imported.archiveDocument.collaboration?.baseRevisionId)
      .toBe("base-revision");
    expect(imported.baseDocument?.collaboration?.revisionId)
      .toBe("base-revision");
    expect(imported.attachmentIdMap.get("shared-attachment"))
      .toBe(imported.attachments[0].id);
    expect(
      imported.document.collaboration?.attachmentAliases?.[
        imported.attachments[0].id
      ]
    ).toBe("shared-attachment");
  });

  it("rejects documents that refer to attachments missing from the archive", async () => {
    const document = createDocument();
    document.pages[0].elements = [];

    await expect(
      buildDocumentArchive(document, [])
    ).rejects.toThrow("داخل آرشیو موجود نیست");
  });
});
