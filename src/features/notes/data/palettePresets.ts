import type {
  NoteTemplateId
} from "../models/noteAppearance.types";

export interface NoteTemplate {
  id: NoteTemplateId;
  name: string;

  pageStyle: "plain" | "ruled" | "grid" | "dots";
  pageColor: string;

  coverBackground: string;
  coverForeground: string;

  pattern:
    | "none"
    | "ruled"
    | "grid"
    | "dots"
    | "diagonal"
    | "circles";
}

export const noteTemplates: NoteTemplate[] = [
  {
    id: "classic",
    name: "کلاسیک",
    pageStyle: "plain",
    pageColor: "#FFFFFF",
    coverBackground: "#F0EDFF",
    coverForeground: "#4F3DD0",
    pattern: "none"
  },
  {
    id: "ruled",
    name: "خط‌دار",
    pageStyle: "ruled",
    pageColor: "#FFFEFA",
    coverBackground: "#EDF4FF",
    coverForeground: "#3975C9",
    pattern: "ruled"
  },
  {
    id: "grid",
    name: "شبکه‌ای",
    pageStyle: "grid",
    pageColor: "#FFFFFF",
    coverBackground: "#E8F4F4",
    coverForeground: "#178D88",
    pattern: "grid"
  },
  {
    id: "dots",
    name: "نقطه‌ای",
    pageStyle: "dots",
    pageColor: "#FFFFFF",
    coverBackground: "#FFF0F4",
    coverForeground: "#D65E89",
    pattern: "dots"
  },
  {
    id: "lavender",
    name: "اسطوخودوسی",
    pageStyle: "plain",
    pageColor: "#FCFAFF",
    coverBackground: "linear-gradient(135deg,#D8CCFF,#A99AF8)",
    coverForeground: "#4933A9",
    pattern: "circles"
  },
  {
    id: "mint",
    name: "نعنایی",
    pageStyle: "ruled",
    pageColor: "#FAFFFD",
    coverBackground: "linear-gradient(135deg,#C5F3DF,#71D6B6)",
    coverForeground: "#176F59",
    pattern: "ruled"
  },
  {
    id: "sunset",
    name: "غروب",
    pageStyle: "plain",
    pageColor: "#FFFCF8",
    coverBackground: "linear-gradient(135deg,#FFB18A,#F56F91)",
    coverForeground: "#8B304E",
    pattern: "circles"
  },
  {
    id: "ocean",
    name: "اقیانوس",
    pageStyle: "plain",
    pageColor: "#F9FDFF",
    coverBackground: "linear-gradient(135deg,#87D8F4,#6486ED)",
    coverForeground: "#173B80",
    pattern: "diagonal"
  },
  {
    id: "rose",
    name: "رز",
    pageStyle: "dots",
    pageColor: "#FFFCFD",
    coverBackground: "linear-gradient(135deg,#F9D0DF,#EFA2C5)",
    coverForeground: "#943F68",
    pattern: "dots"
  },
  {
    id: "blueprint",
    name: "نقشه مهندسی",
    pageStyle: "grid",
    pageColor: "#17243D",
    coverBackground: "#202E50",
    coverForeground: "#D7E5FF",
    pattern: "grid"
  }
];

export function getNoteTemplate(
  id: NoteTemplateId
): NoteTemplate {
  return (
    noteTemplates.find((template) => template.id === id) ??
    noteTemplates[0]
  );
}