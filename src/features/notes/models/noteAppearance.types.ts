export type NoteIconId =
  | "notebook"
  | "book"
  | "graduation"
  | "idea"
  | "heart"
  | "work"
  | "science"
  | "music"
  | "art"
  | "star";

export type NoteTemplateId =
  | "classic"
  | "ruled"
  | "grid"
  | "dots"
  | "lavender"
  | "mint"
  | "sunset"
  | "ocean"
  | "rose"
  | "blueprint";

export interface NoteAppearance {
  paletteId: string;
  accentColor: string;
  icon: NoteIconId;
  templateId: NoteTemplateId;
}

export const DEFAULT_NOTE_APPEARANCE: NoteAppearance = {
  paletteId: "aurora",
  accentColor: "#6C5CE7",
  icon: "notebook",
  templateId: "classic"
};