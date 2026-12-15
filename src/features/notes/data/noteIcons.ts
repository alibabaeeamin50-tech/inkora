import type { LucideIcon } from "lucide-react";

import {
  NotebookPen,
  BookOpen,
  GraduationCap,
  Lightbulb,
  Heart,
  Briefcase,
  FlaskConical,
  Music,
  Palette,
  Star
} from "lucide-react";

import type {
  NoteIconId
} from "../models/noteAppearance.types";

export interface NoteIconOption {
  id: NoteIconId;
  label: string;
  Icon: LucideIcon;
}

export const noteIconOptions: NoteIconOption[] = [
  { id: "notebook", label: "دفتر", Icon: NotebookPen },
  { id: "book", label: "کتاب", Icon: BookOpen },
  { id: "graduation", label: "دانشگاه", Icon: GraduationCap },
  { id: "idea", label: "ایده", Icon: Lightbulb },
  { id: "heart", label: "شخصی", Icon: Heart },
  { id: "work", label: "کاری", Icon: Briefcase },
  { id: "science", label: "علمی", Icon: FlaskConical },
  { id: "music", label: "موسیقی", Icon: Music },
  { id: "art", label: "هنری", Icon: Palette },
  { id: "star", label: "مهم", Icon: Star }
];