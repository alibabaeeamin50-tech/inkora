import JSZip from "jszip";
import { nanoid } from "nanoid";
import { z } from "zod";

import type {
  DocumentCollaboration,
  DocumentModel
} from "../models/document.types";

import type {
  DocumentElement,
  Point,
  ShapeDesignId,
  ShapeKind,
  TableColorId,
  TableDesignId,
  TextCardColorId,
  TextCardTemplateId
} from "../models/element.types";

import type {
  TaskListColorId
} from "../../planner/models/taskList.types";

import type {
  TreeDiagramColorId,
  TreeDiagramDesignId
} from "../../tree-diagrams/models/treeDiagram.types";

import {
  TIMELINE_COLOR_IDS,
  TIMELINE_DESIGN_IDS
} from "../../timelines/models/timeline.types";

import {
  CHART_COLOR_IDS,
  CHART_DESIGN_IDS
} from "../../charts/models/chart.types";
import {
  ROADMAP_COLOR_IDS,
  ROADMAP_DESIGN_IDS
} from "../../roadmaps/models/roadmap.types";
import {
  SHAPE_DESIGNS,
  SHAPE_KINDS
} from "../../shapes/models/shapeCatalog";

import {
  ensureElementLinkCodes,
  pruneDeletedElementLinks as pruneDocumentLinks
} from "./elementLinkService";
import {
  areMergeValuesEqual
} from "./documentMergeService";

import type {
  CollaborationSnapshotRecord,
  MediaBlobRecord
} from "../../storage/models/storage.types";

import { inkoraDB } from "../../storage/db/inkora.db";

const ARCHIVE_FORMAT = "inkora-note";
const ARCHIVE_VERSION = 2;
const MAX_ARCHIVE_SIZE = 500 * 1024 * 1024;
const MAX_ATTACHMENT_COUNT = 10_000;

const pointSchema: z.ZodType<Point> = z.object({
  x: z.number().finite(),
  y: z.number().finite()
});

const elementBaseSchema = z.object({
  id: z.string().min(1),
  position: pointSchema,
  size: z.object({
    width: z.number().finite(),
    height: z.number().finite()
  }),
  rotation: z.number().finite(),
  zIndex: z.number().int(),
  locked: z.boolean().optional(),
  hidden: z.boolean().optional(),
  linkCode: z.string().regex(/^[1-9]\d{9}$/).optional(),
  linkedElementIds: z.array(z.string().min(1)).optional()
});

const inkStyleSchema = z.object({
  color: z.string(),
  width: z.number().finite(),
  opacity: z.number().finite(),
  smoothing: z.number().finite(),
  thinning: z.number().finite(),
  tool: z.enum([
    "ballpoint",
    "fountain",
    "fineliner",
    "mechanical-pencil",
    "soft-pencil",
    "brush",
    "marker",
    "highlighter",
    "calligraphy",
    "neon-pen"
  ])
});

const treeSettingsSchema = z.object({
  direction: z.enum(["vertical", "horizontal"]),
  nodeWidth: z.number().finite(),
  nodeHeight: z.number().finite(),
  horizontalGap: z.number().finite(),
  verticalGap: z.number().finite(),
  lineWidth: z.number().finite(),
  lineStyle: z.enum(["solid", "dashed", "dotted"]),
  designId: z.enum([
    "classic", "rounded", "pill", "outline", "glass", "shadow",
    "flat", "gradient", "double", "soft", "sharp", "minimal",
    "academic", "neon", "card", "ribbon", "badge", "compact",
    "elegant", "pastel"
  ] satisfies TreeDiagramDesignId[]),
  colorId: z.enum([
    "violet", "ocean", "mint", "coral", "amber", "slate",
    "rose", "indigo", "emerald", "mono", "berry", "sky",
    "lavender", "forest", "sunset", "aqua", "plum", "graphite",
    "lemon", "ruby"
  ] satisfies TreeDiagramColorId[])
});

const taskColorIdSchema = z.custom<TaskListColorId>(
  (value) =>
    typeof value === "string" &&
    /^(rose|coral|orange|amber|lime|mint|teal|sky|blue|violet)-(mist|light|soft|bright|deep)$/.test(value)
);

const elementSchema: z.ZodType<DocumentElement> = z.discriminatedUnion("type", [
  elementBaseSchema.extend({
    type: z.literal("stroke"),
    points: z.array(z.object({
      x: z.number().finite(),
      y: z.number().finite(),
      pressure: z.number().finite(),
      time: z.number().finite(),
      tiltX: z.number().finite().optional(),
      tiltY: z.number().finite().optional()
    })),
    style: inkStyleSchema
  }),
  elementBaseSchema.extend({
    type: z.literal("shape"),
    shapeKind: z.custom<ShapeKind>(
      (value: unknown) =>
        typeof value === "string" &&
        SHAPE_KINDS.some((kind) => kind === value)
    ),
    designId: z.custom<ShapeDesignId>(
      (value: unknown) =>
        typeof value === "string" &&
        SHAPE_DESIGNS.some((design) => design.id === value)
    ).optional(),
    vertices: z.array(pointSchema).optional(),
    fill: z.string(),
    stroke: z.string(),
    strokeWidth: z.number().finite()
  }),
  elementBaseSchema.extend({
    type: z.literal("line"),
    start: pointSchema,
    end: pointSchema,
    color: z.string(),
    width: z.number().finite(),
    lineStyle: z.enum(["solid", "dashed", "dotted"])
  }),
  elementBaseSchema.extend({
    type: z.literal("text"),
    text: z.string(),
    color: z.string(),
    fontSize: z.number().finite(),
    fontFamily: z.string(),
    align: z.enum(["right", "left", "center", "justify"])
  }),
  elementBaseSchema.extend({
    type: z.literal("media"),
    mediaType: z.enum(["image", "video", "audio"]),
    attachmentId: z.string().min(1),
    title: z.string().optional(),
    embeddedPptxAudio: z.boolean().optional(),
    compact: z.boolean().optional(),
    durationMs: z.number().finite().optional()
  }),
  elementBaseSchema.extend({
    type: z.literal("sticky-note"),
    text: z.string(),
    background: z.string(),
    color: z.string()
  }),
  elementBaseSchema.extend({
    type: z.literal("table"),
    title: z.string(),
    rows: z.array(z.array(z.object({
      id: z.string().min(1),
      value: z.string(),
      checked: z.boolean().optional(),
      highlighted: z.boolean().optional(),
      available: z.boolean().optional(),
      startTime: z.string().optional(),
      endTime: z.string().optional()
    }))),
    designId: z.enum([
      "classic", "minimal", "striped", "bordered", "rounded",
      "academic", "modern", "compact", "colorful", "elegant"
    ] satisfies TableDesignId[]),
    colorId: z.enum([
      "violet", "ocean", "mint", "coral", "amber",
      "slate", "rose", "indigo", "emerald", "mono"
    ] satisfies TableColorId[]),
    hasHeaderRow: z.boolean(),
    isPlanner: z.boolean().optional(),
    isWeeklyPlanner: z.boolean().optional(),
    hasTimeColumn: z.boolean().optional()
  }),
  elementBaseSchema.extend({
    type: z.literal("chart"),
    chartType: z.string(),
    title: z.string(),
    data: z.array(z.record(z.string(), z.union([z.string(), z.number()]))),
    series: z.array(z.object({
      key: z.enum(["value", "value2", "value3"]),
      label: z.string()
    })).optional(),
    designId: z.enum(CHART_DESIGN_IDS).optional(),
    colorId: z.enum(CHART_COLOR_IDS).optional()
  }),
  elementBaseSchema.extend({
    type: z.literal("diagram"),
    title: z.string().optional(),
    nodes: z.array(z.object({
      id: z.string().min(1),
      label: z.string(),
      position: pointSchema,
      collapsed: z.boolean().optional()
    })),
    edges: z.array(z.object({
      id: z.string().min(1),
      source: z.string(),
      target: z.string(),
      label: z.string().optional()
    })),
    settings: treeSettingsSchema.optional()
  }),
  elementBaseSchema.extend({
    type: z.literal("link"),
    url: z.string(),
    title: z.string()
  }),
  elementBaseSchema.extend({
    type: z.literal("task-list"),
    title: z.string().optional(),
    designId: z.enum([
      "minimal", "outline", "soft", "solid", "glass", "elevated",
      "dashed", "double", "top-accent", "side-accent", "striped",
      "gradient", "pill", "compact", "card", "neon", "inset",
      "underline", "ticket", "paper"
    ]).optional(),
    colorId: taskColorIdSchema.optional(),
    tasks: z.array(z.object({
      id: z.string().min(1),
      text: z.string(),
      completed: z.boolean(),
      dueDate: z.string().optional()
    }))
  }),
  elementBaseSchema.extend({
    type: z.literal("text-card"),
    content: z.string(),
    templateId: z.enum([
      "minimal", "outline", "soft", "top-accent", "side-accent",
      "dashed", "quote", "underline", "elevated", "glass"
    ] satisfies TextCardTemplateId[]),
    colorId: z.enum([
      "violet", "ocean", "mint", "coral", "amber", "slate",
      "rose", "indigo", "emerald", "mono", "transparent"
    ] satisfies TextCardColorId[]),
    textColor: z.string()
  }),
  elementBaseSchema.extend({
    type: z.literal("timeline"),
    title: z.string(),
    entries: z.array(z.object({
      id: z.string().min(1),
      parentId: z.string().min(1).optional(),
      title: z.string(),
      phase: z.string(),
      date: z.string(),
      status: z.enum(["completed", "in-progress", "upcoming"])
    })),
    designId: z.enum(TIMELINE_DESIGN_IDS),
    colorId: z.enum(TIMELINE_COLOR_IDS)
  }),
  elementBaseSchema.extend({
    type: z.literal("roadmap"),
    sourceElementId: z.string().min(1),
    targetElementId: z.string().min(1),
    control1: pointSchema,
    control2: pointSchema,
    designId: z.enum(ROADMAP_DESIGN_IDS),
    colorId: z.enum(ROADMAP_COLOR_IDS)
  }),
  elementBaseSchema.extend({
    type: z.literal("icon"),
    iconName: z.string(),
    color: z.string(),
    animation: z.string().optional()
  })
]);

const pageLineStyleSchema = z.object({
  kind: z.enum(["none", "solid", "ruled", "decorative"]),
  color: z.string(),
  opacity: z.number().finite(),
  spacing: z.number().finite(),
  thickness: z.number().finite(),
  showMargin: z.boolean(),
  decorativePattern: z.enum(["double", "dotted", "dashed"])
});

const documentStructureSchema: z.ZodType<DocumentModel> = z.object({
  id: z.string().min(1),
  kind: z.enum(["note", "pdf", "pptx"]),
  title: z.string(),
  pages: z.array(z.object({
    id: z.string().min(1),
    pageNumber: z.number().int().positive(),
    background: z.object({
      type: z.enum([
        "plain", "ruled", "grid", "dots", "rounded-squares",
        "soft-circles", "waves", "diagonal-dashes", "hexagons",
        "diamonds", "corner-frame", "arches", "confetti",
        "isometric-cubes", "image"
      ]),
      color: z.string(),
      lineStyle: pageLineStyleSchema.optional(),
      imageAttachmentId: z.string().optional()
    }),
    scrollExtent: z.object({
      horizontal: z.number().finite(),
      vertical: z.number().finite()
    }).optional(),
    pdfPageIndex: z.number().int().nonnegative().optional(),
    pptxSlideIndex: z.number().int().nonnegative().optional(),
    elements: z.array(elementSchema)
  })),
  source: z.object({
    attachmentId: z.string().min(1),
    fileName: z.string(),
    mimeType: z.string(),
    pageCount: z.number().int().positive()
  }).optional(),
  appearance: z.object({
    paletteId: z.string(),
    accentColor: z.string(),
    icon: z.enum([
      "notebook", "book", "graduation", "idea", "heart",
      "work", "science", "music", "art", "star"
    ]),
    templateId: z.enum([
      "classic", "ruled", "grid", "dots", "lavender",
      "mint", "sunset", "ocean", "rose", "blueprint"
    ])
  }).optional(),
  collaboration: z.object({
    lineageId: z.string().min(1),
    revisionId: z.string().min(1),
    baseRevisionId: z.string().min(1).optional(),
    attachmentAliases: z.record(z.string(), z.string()).optional()
  }).optional(),
  createdAt: z.number().finite(),
  updatedAt: z.number().finite(),
  schemaVersion: z.literal(1)
}).passthrough();

const documentSchema = z.custom<DocumentModel>(
  (value) => documentStructureSchema.safeParse(value).success
);

const manifestSchema = z.object({
  format: z.literal(ARCHIVE_FORMAT),
  version: z.union([z.literal(1), z.literal(ARCHIVE_VERSION)]),
  attachments: z.array(z.object({
    id: z.string().min(1),
    path: z.string().min(1),
    mimeType: z.string().max(255),
    fileName: z.string(),
    createdAt: z.number().finite(),
    size: z.number().int().nonnegative()
  }))
});

export async function buildDocumentArchive(
  document: DocumentModel,
  attachments: MediaBlobRecord[],
  options: {
    archiveDocument?: DocumentModel;
    archiveAttachmentIds?: ReadonlyMap<string, string>;
    baseDocument?: DocumentModel;
  } = {}
): Promise<Blob> {
  const archiveDocument = options.archiveDocument ?? document;
  const parsedDocument = documentSchema.safeParse(archiveDocument);

  if (!parsedDocument.success) {
    throw new Error("این سند ساختار معتبری برای انتقال ندارد.");
  }

  if (attachments.length > MAX_ATTACHMENT_COUNT) {
    throw new Error("تعداد فایل‌های ضمیمه از حد مجاز بیشتر است.");
  }

  const attachmentIds = new Set<string>();
  const archiveAttachmentIds = new Set<string>();
  let totalSize = 0;

  const attachmentEntries = attachments.map((attachment, index) => {
    if (
      attachment.documentId !== document.id ||
      !attachment.id ||
      attachmentIds.has(attachment.id)
    ) {
      throw new Error("فهرست فایل‌های ضمیمهٔ سند معتبر نیست.");
    }

    attachmentIds.add(attachment.id);
    const archiveAttachmentId =
      options.archiveAttachmentIds?.get(attachment.id) ?? attachment.id;
    if (archiveAttachmentIds.has(archiveAttachmentId)) {
      throw new Error("شناسهٔ فایل‌های ضمیمهٔ انتقال یکتا نیست.");
    }
    archiveAttachmentIds.add(archiveAttachmentId);
    totalSize += attachment.blob.size;

    if (totalSize > MAX_ARCHIVE_SIZE) {
      throw new Error("حجم کل ضمیمه‌ها از محدودیت ۵۰۰ مگابایت بیشتر است.");
    }

    return {
      metadata: {
        id: archiveAttachmentId,
        path: `attachments/${index}.bin`,
        mimeType: attachment.mimeType,
        fileName: attachment.fileName,
        createdAt: attachment.createdAt,
        size: attachment.blob.size
      },
      blob: attachment.blob
    };
  });

  validateAttachmentReferences(parsedDocument.data, archiveAttachmentIds);

  const parsedBaseDocument = options.baseDocument
    ? documentSchema.safeParse(options.baseDocument)
    : null;
  if (parsedBaseDocument && !parsedBaseDocument.success) {
    throw new Error("نسخهٔ پایهٔ سند ساختار معتبری ندارد.");
  }

  const zip = new JSZip();

  zip.file("manifest.json", JSON.stringify({
    format: ARCHIVE_FORMAT,
    version: ARCHIVE_VERSION,
    attachments: attachmentEntries.map(({ metadata }) => metadata)
  }));
  zip.file("document.json", JSON.stringify(parsedDocument.data));
  if (parsedBaseDocument?.success) {
    zip.file("base.json", JSON.stringify(parsedBaseDocument.data));
  }

  for (const entry of attachmentEntries) {
    zip.file(entry.metadata.path, entry.blob);
  }

  const archive = await zip.generateAsync({
    type: "blob",
    mimeType: "application/vnd.inkora+zip",
    compression: "DEFLATE",
    compressionOptions: { level: 3 }
  });
  if (archive.size > MAX_ARCHIVE_SIZE) {
    throw new Error("حجم فایل انتقال از محدودیت ۵۰۰ مگابایت بیشتر است.");
  }
  return archive;
}

export interface PreparedDocumentArchive {
  archive: Blob;
  document: DocumentModel;
}

function remapDocumentAttachments(
  document: DocumentModel,
  aliases: Record<string, string>
): DocumentModel {
  const remap = (id: string | undefined) =>
    id ? aliases[id] ?? id : id;

  return {
    ...document,
    source: document.source
      ? {
          ...document.source,
          attachmentId: remap(document.source.attachmentId) ?? ""
        }
      : undefined,
    pages: document.pages.map((page) => ({
      ...page,
      background: {
        ...page.background,
        imageAttachmentId: remap(page.background.imageAttachmentId)
      },
      elements: page.elements.map((element) =>
        element.type === "media"
          ? {
              ...element,
              attachmentId: remap(element.attachmentId) ?? ""
            }
          : element
      )
    }))
  };
}

function serializeCollaboration(
  collaboration: DocumentCollaboration
): DocumentCollaboration {
  return {
    lineageId: collaboration.lineageId,
    revisionId: collaboration.revisionId,
    baseRevisionId: collaboration.baseRevisionId
  };
}

function snapshotRecordId(documentId: string, revisionId: string): string {
  return `${documentId}:${revisionId}`;
}

export async function prepareDocumentArchive(
  document: DocumentModel
): Promise<PreparedDocumentArchive> {
  const attachments = await inkoraDB.media
    .where("documentId")
    .equals(document.id)
    .toArray();

  const previous = document.collaboration;
  const aliases = { ...(previous?.attachmentAliases ?? {}) };
  for (const attachment of attachments) {
    aliases[attachment.id] ??= nanoid();
  }

  const collaboration: DocumentCollaboration = {
    lineageId: previous?.lineageId ?? nanoid(),
    revisionId: nanoid(),
    baseRevisionId: previous?.baseRevisionId,
    attachmentAliases: aliases
  };
  const preparedDocument: DocumentModel = {
    ...document,
    collaboration
  };
  const archiveDocument: DocumentModel = {
    ...remapDocumentAttachments(preparedDocument, aliases),
    collaboration: serializeCollaboration(collaboration)
  };
  const parsedArchiveDocument = documentSchema.safeParse(archiveDocument);
  if (!parsedArchiveDocument.success) {
    throw new Error("این سند ساختار معتبری برای انتقال ندارد.");
  }
  const normalizedArchiveDocument = parsedArchiveDocument.data;

  let baseDocument: DocumentModel;
  if (collaboration.baseRevisionId) {
    const snapshot = await inkoraDB.collaborationSnapshots.get(
      snapshotRecordId(document.id, collaboration.baseRevisionId)
    );
    if (
      !snapshot ||
      snapshot.lineageId !== collaboration.lineageId ||
      snapshot.document.collaboration?.revisionId !==
        collaboration.baseRevisionId
    ) {
      throw new Error(
        "نسخهٔ پایهٔ این یادداشت پیدا نشد؛ برای ادامه، فایل را به‌عنوان کپی وارد کن."
      );
    }
    baseDocument = snapshot.document;
  } else {
    baseDocument = normalizedArchiveDocument;
  }

  const archiveAttachmentIds = new Map(
    attachments.map((attachment) => [
      attachment.id,
      aliases[attachment.id]
    ])
  );
  const archive = await buildDocumentArchive(
    document,
    attachments,
    {
      archiveDocument: normalizedArchiveDocument,
      archiveAttachmentIds,
      baseDocument
    }
  );

  const snapshot: CollaborationSnapshotRecord = {
    id: snapshotRecordId(document.id, collaboration.revisionId),
    documentId: document.id,
    lineageId: collaboration.lineageId,
    revisionId: collaboration.revisionId,
    document: normalizedArchiveDocument
  };
  await inkoraDB.collaborationSnapshots.put(snapshot);

  return { archive, document: preparedDocument };
}

export async function createDocumentArchive(
  document: DocumentModel
): Promise<Blob> {
  return (await prepareDocumentArchive(document)).archive;
}

export interface ReadDocumentArchiveResult {
  document: DocumentModel;
  attachments: MediaBlobRecord[];
  archiveDocument: DocumentModel;
  baseDocument?: DocumentModel;
  attachmentIdMap: Map<string, string>;
}

export async function readDocumentArchive(
  file: File
): Promise<ReadDocumentArchiveResult> {
  if (!file.name.toLowerCase().endsWith(".inkora")) {
    throw new Error("فایل انتخاب‌شده پسوند .inkora ندارد.");
  }

  if (file.size > MAX_ARCHIVE_SIZE) {
    throw new Error("حجم فایل انتقال بیشتر از ۵۰۰ مگابایت است.");
  }

  let zip: JSZip;

  try {
    zip = await JSZip.loadAsync(file);
  } catch {
    throw new Error("فایل انتقال خراب است یا قالب Inkora را ندارد.");
  }

  const manifestFile = zip.file("manifest.json");
  const documentFile = zip.file("document.json");
  const baseDocumentFile = zip.file("base.json");

  if (!manifestFile || !documentFile) {
    throw new Error("فایل انتقال، اطلاعات سند یا manifest را ندارد.");
  }

  let rawManifest: unknown;
  let rawDocument: unknown;
  let rawBaseDocument: unknown;

  try {
    [rawManifest, rawDocument, rawBaseDocument] = await Promise.all([
      manifestFile.async("string").then((value) => JSON.parse(value)),
      documentFile.async("string").then((value) => JSON.parse(value)),
      baseDocumentFile
        ? baseDocumentFile.async("string").then((value) => JSON.parse(value))
        : Promise.resolve(undefined)
    ]);
  } catch {
    throw new Error("اطلاعات داخل فایل انتقال قابل‌خواندن نیست.");
  }

  const parsedManifest = manifestSchema.safeParse(rawManifest);
  const parsedDocument = documentSchema.safeParse(rawDocument);
  const parsedBaseDocument =
    rawBaseDocument === undefined
      ? undefined
      : documentSchema.safeParse(rawBaseDocument);

  if (!parsedManifest.success) {
    throw new Error("نسخه یا ساختار manifest فایل انتقال پشتیبانی نمی‌شود.");
  }

  if (!parsedDocument.success) {
    throw new Error("ساختار سند داخل فایل انتقال معتبر نیست.");
  }
  if (parsedBaseDocument && !parsedBaseDocument.success) {
    throw new Error("نسخهٔ پایهٔ سند داخل فایل انتقال معتبر نیست.");
  }

  const manifest = parsedManifest.data;
  const archiveDocument = parsedDocument.data;
  const baseDocument = parsedBaseDocument?.success
    ? parsedBaseDocument.data
    : undefined;
  const incomingCollaboration = archiveDocument.collaboration;
  if (incomingCollaboration?.baseRevisionId) {
    if (
      !baseDocument?.collaboration ||
      baseDocument.collaboration.lineageId !==
        incomingCollaboration.lineageId ||
      baseDocument.collaboration.revisionId !==
        incomingCollaboration.baseRevisionId
    ) {
      throw new Error("نسخهٔ پایهٔ فایل انتقال با اطلاعات همکاری هم‌خوانی ندارد.");
    }
  }

  if (manifest.attachments.length > MAX_ATTACHMENT_COUNT) {
    throw new Error("تعداد فایل‌های ضمیمه از حد مجاز بیشتر است.");
  }

  const originalIds = new Set<string>();
  const newIds = new Map<string, string>();
  const expectedFiles = new Set([
    "manifest.json",
    "document.json",
    ...(baseDocumentFile ? ["base.json"] : []),
    ...manifest.attachments.map(({ path }) => path)
  ]);

  for (const [path, entry] of Object.entries(zip.files)) {
    if (
      entry.unsafeOriginalName &&
      entry.unsafeOriginalName !== path
    ) {
      throw new Error("آرشیو شامل مسیر فایل نامعتبر است.");
    }

    if (!entry.dir && !expectedFiles.has(path)) {
      throw new Error("آرشیو شامل فایل‌هایی خارج از قالب Inkora است.");
    }

    if (entry.dir && path !== "attachments/") {
      throw new Error("مسیر پوشه‌های آرشیو معتبر نیست.");
    }
  }

  let totalSize = 0;
  const importedAttachments: MediaBlobRecord[] = [];

  for (const [index, metadata] of manifest.attachments.entries()) {
    if (
      metadata.path !== `attachments/${index}.bin` ||
      originalIds.has(metadata.id)
    ) {
      throw new Error("فهرست فایل‌های ضمیمهٔ آرشیو معتبر نیست.");
    }

    originalIds.add(metadata.id);
    totalSize += metadata.size;

    if (totalSize > MAX_ARCHIVE_SIZE) {
      throw new Error("حجم کل ضمیمه‌ها از محدودیت ۵۰۰ مگابایت بیشتر است.");
    }

    const zipEntry = zip.file(metadata.path);

    if (!zipEntry || zipEntry.dir) {
      throw new Error(`فایل ضمیمهٔ «${metadata.fileName}» در آرشیو پیدا نشد.`);
    }

    const zipBlob = await zipEntry.async("blob");

    if (zipBlob.size !== metadata.size) {
      throw new Error(`فایل ضمیمهٔ «${metadata.fileName}» ناقص یا خراب است.`);
    }

    const blob = new Blob([zipBlob], { type: metadata.mimeType });
    const id = nanoid();
    newIds.set(metadata.id, id);

    importedAttachments.push({
      id,
      documentId: "",
      mimeType: metadata.mimeType,
      fileName: metadata.fileName,
      blob,
      createdAt: metadata.createdAt
    });
  }

  validateAttachmentReferences(parsedDocument.data, originalIds);

  const documentId = nanoid();
  const mapAttachmentId = (id: string) => {
    const mappedId = newIds.get(id);

    if (!mappedId) {
      throw new Error("سند به یک فایل ضمیمهٔ موجود در آرشیو ارجاع نمی‌دهد.");
    }

    return mappedId;
  };

  const document: DocumentModel = {
    ...archiveDocument,
    id: documentId,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    source: parsedDocument.data.source
      ? {
          ...parsedDocument.data.source,
          attachmentId: mapAttachmentId(
            parsedDocument.data.source.attachmentId
          )
        }
      : undefined,
    pages: parsedDocument.data.pages.map((page) => ({
      ...page,
      background: {
        ...page.background,
        imageAttachmentId: page.background.imageAttachmentId
          ? mapAttachmentId(page.background.imageAttachmentId)
          : undefined
      },
      elements: page.elements.map((element) =>
        element.type === "media"
          ? {
              ...element,
              attachmentId: mapAttachmentId(element.attachmentId)
            }
          : element
      )
    }))
  };
  if (incomingCollaboration) {
    document.collaboration = {
      ...serializeCollaboration(incomingCollaboration),
      attachmentAliases: Object.fromEntries(
        [...newIds.entries()].map(([archiveId, localId]) => [
          localId,
          archiveId
        ])
      )
    };
  }

  return {
    document,
    attachments: importedAttachments.map((attachment) => ({
      ...attachment,
      documentId
    })),
    archiveDocument,
    baseDocument,
    attachmentIdMap: new Map(
      [...newIds.entries()].map(([archiveId, localId]) => [
        archiveId,
        localId
      ])
    )
  };
}

export async function importParsedDocumentArchive(
  imported: ReadDocumentArchiveResult
): Promise<DocumentModel> {
  const document = { ...imported.document };
  const incomingCollaboration = imported.archiveDocument.collaboration;
  let snapshot: CollaborationSnapshotRecord | undefined;

  if (incomingCollaboration) {
    if (!imported.baseDocument) {
      throw new Error("فایل همکاری، نسخهٔ پایه را ندارد.");
    }

    document.collaboration = {
      lineageId: incomingCollaboration.lineageId,
      revisionId: incomingCollaboration.revisionId,
      baseRevisionId: incomingCollaboration.revisionId,
      attachmentAliases:
        imported.document.collaboration?.attachmentAliases ?? {}
    };
    snapshot = {
      id: snapshotRecordId(document.id, incomingCollaboration.revisionId),
      documentId: document.id,
      lineageId: incomingCollaboration.lineageId,
      revisionId: incomingCollaboration.revisionId,
      document: imported.archiveDocument
    };
  }

  await inkoraDB.transaction(
    "rw",
    inkoraDB.documents,
    inkoraDB.media,
    inkoraDB.collaborationSnapshots,
    async () => {
      if (imported.attachments.length > 0) {
        await inkoraDB.media.bulkAdd(imported.attachments);
      }

      await inkoraDB.documents.add(document);
      if (snapshot) {
        await inkoraDB.collaborationSnapshots.add(snapshot);
      }
    }
  );

  return document;
}

export async function importDocumentArchive(
  file: File
): Promise<DocumentModel> {
  return importParsedDocumentArchive(await readDocumentArchive(file));
}

function remapStableAttachmentIds(
  document: DocumentModel,
  aliases: Record<string, string>
): DocumentModel {
  const localByStable = new Map(
    Object.entries(aliases).map(([localId, stableId]) => [
      stableId,
      localId
    ])
  );
  const remap = (id: string | undefined) => {
    if (!id) return id;
    const localId = localByStable.get(id);
    if (!localId) {
      throw new Error(`فایل ضمیمهٔ «${id}» در یادداشت پیدا نشد.`);
    }
    return localId;
  };

  return {
    ...document,
    source: document.source
      ? {
          ...document.source,
          attachmentId: remap(document.source.attachmentId) ?? ""
        }
      : undefined,
    pages: document.pages.map((page) => ({
      ...page,
      background: {
        ...page.background,
        imageAttachmentId: remap(page.background.imageAttachmentId)
      },
      elements: page.elements.map((element) =>
        element.type === "media"
          ? {
              ...element,
              attachmentId: remap(element.attachmentId) ?? ""
            }
          : element
      )
    }))
  };
}

function getDocumentAttachmentIds(document: DocumentModel): Set<string> {
  return new Set(
    [
      document.source?.attachmentId,
      ...document.pages.flatMap((page) => [
        page.background.imageAttachmentId,
        ...page.elements.flatMap((element) =>
          element.type === "media" ? [element.attachmentId] : []
        )
      ])
    ].filter((id): id is string => Boolean(id))
  );
}

export async function applyDocumentMerge(
  target: DocumentModel,
  mergedArchiveDocument: DocumentModel,
  imported: ReadDocumentArchiveResult
): Promise<DocumentModel> {
  const targetCollaboration = target.collaboration;
  const incomingCollaboration = imported.archiveDocument.collaboration;
  const baseRevisionId = incomingCollaboration?.baseRevisionId;
  if (
    !targetCollaboration ||
    !incomingCollaboration ||
    !baseRevisionId ||
    targetCollaboration.lineageId !== incomingCollaboration.lineageId
  ) {
    throw new Error("این فایل به یادداشت انتخاب‌شده تعلق ندارد.");
  }

  const mergedDocument = await inkoraDB.transaction(
    "rw",
    inkoraDB.documents,
    inkoraDB.media,
    inkoraDB.collaborationSnapshots,
    async () => {
      const current = await inkoraDB.documents.get(target.id);
      if (!current || current.updatedAt !== target.updatedAt) {
        throw new Error(
          "یادداشت پس از بازشدن پنجرهٔ ادغام تغییر کرده است. آن را دوباره بررسی کن."
        );
      }

      const base = await inkoraDB.collaborationSnapshots.get(
        snapshotRecordId(target.id, baseRevisionId)
      );
      if (
        !base ||
        base.lineageId !== targetCollaboration.lineageId ||
        base.document.collaboration?.revisionId !== baseRevisionId ||
        !imported.baseDocument ||
        !areMergeValuesEqual(base.document, imported.baseDocument)
      ) {
        throw new Error(
          "نسخهٔ پایهٔ این تغییر در یادداشت پیدا نشد؛ فایل را به‌عنوان کپی وارد کن."
        );
      }

      const stableAttachmentIds = getDocumentAttachmentIds(
        mergedArchiveDocument
      );
      const aliases = {
        ...(current.collaboration?.attachmentAliases ?? {})
      };
      const localByStable = new Map(
        Object.entries(aliases).map(([localId, stableId]) => [
          stableId,
          localId
        ])
      );
      const addedAttachments: MediaBlobRecord[] = [];

      for (const stableId of stableAttachmentIds) {
        if (localByStable.has(stableId)) continue;

        const unsharedLocalAttachment =
          await inkoraDB.media.get(stableId);
        if (unsharedLocalAttachment?.documentId === current.id) {
          aliases[stableId] = stableId;
          localByStable.set(stableId, stableId);
          continue;
        }

        const importedLocalId = imported.attachmentIdMap.get(stableId);
        const attachment = importedLocalId
          ? imported.attachments.find(
              (item) => item.id === importedLocalId
            )
          : undefined;
        if (!attachment || !importedLocalId) {
          throw new Error(
            `فایل ضمیمهٔ «${stableId}» در به‌روزرسانی وجود ندارد.`
          );
        }

        aliases[importedLocalId] = stableId;
        localByStable.set(stableId, importedLocalId);
        addedAttachments.push({
          ...attachment,
          documentId: current.id
        });
      }

      const localDocument = remapStableAttachmentIds(
        mergedArchiveDocument,
        aliases
      );
      const finalDocument = ensureElementLinkCodes(pruneDocumentLinks({
        ...localDocument,
        id: current.id,
        createdAt: current.createdAt,
        updatedAt: Date.now(),
        collaboration: {
          ...current.collaboration!,
          revisionId: nanoid(),
          attachmentAliases: aliases
        }
      }));

      if (addedAttachments.length > 0) {
        await inkoraDB.media.bulkAdd(addedAttachments);
      }
      await inkoraDB.documents.put(finalDocument);
      return finalDocument;
    }
  );

  return mergedDocument;
}

function validateAttachmentReferences(
  document: DocumentModel,
  attachmentIds: Set<string>
): void {
  const references = [
    document.source?.attachmentId,
    ...document.pages.flatMap((page) => [
      page.background.imageAttachmentId,
      ...page.elements.flatMap((element) =>
        element.type === "media" ? [element.attachmentId] : []
      )
    ])
  ].filter((id): id is string => Boolean(id));

  for (const attachmentId of references) {
    if (!attachmentIds.has(attachmentId)) {
      throw new Error("سند به فایلی ارجاع می‌دهد که داخل آرشیو موجود نیست.");
    }
  }
}
