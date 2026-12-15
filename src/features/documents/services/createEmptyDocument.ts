import { nanoid } from "nanoid";

import type {
  DocumentModel
} from "../models/document.types";

import type {
  NoteAppearance
} from "../../notes/models/noteAppearance.types";

import {
  DEFAULT_NOTE_APPEARANCE
} from "../../notes/models/noteAppearance.types";

import {
  getNoteTemplate
} from "../../notes/data/noteTemplates";

export interface CreateNoteInput {
  title: string;
  appearance: NoteAppearance;
}

export function createEmptyNote(
  input?: Partial<CreateNoteInput>
): DocumentModel {
  const now = Date.now();

  const appearance: NoteAppearance = {
    ...DEFAULT_NOTE_APPEARANCE,
    ...(input?.appearance ?? {})
  };

  const template = getNoteTemplate(
    appearance.templateId
  );

  return {
    id: nanoid(),

    kind: "note",

    title: input?.title?.trim() || "یادداشت جدید",

    appearance,

    schemaVersion: 1,

    createdAt: now,

    updatedAt: now,

    pages: [
      {
        id: nanoid(),

        pageNumber: 1,

        background: {
          type: template.pageStyle,
          color: template.pageColor
        },

        elements: []
      }
    ]
  };
}