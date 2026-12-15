import type { LucideIcon } from "lucide-react";

import {
  Pen,
  PenLine,
  Pencil,
  Brush,
  Highlighter,
  Feather,
  Paintbrush,
  Sparkles,
  Minus,
  Edit3
} from "lucide-react";

import type {
  InkTool,
  InkStyle
} from "../models/ink.types";

export interface InkToolPreset {
  id: InkTool;
  label: string;
  description: string;
  Icon: LucideIcon;
  style: Omit<InkStyle, "color" | "width">;
  defaultWidth: number;
}

export const inkToolPresets: InkToolPreset[] = [
  {
    id: "ballpoint",
    label: "خودکار",
    description: "نوشتار روان و دقیق",
    Icon: Pen,
    defaultWidth: 3,
    style: {
      tool: "ballpoint",
      opacity: 0.96,
      smoothing: 0.65,
      thinning: 0.42
    }
  },
  {
    id: "fountain",
    label: "خودنویس",
    description: "ضخامت متغیر با فشار قلم",
    Icon: Feather,
    defaultWidth: 4,
    style: {
      tool: "fountain",
      opacity: 1,
      smoothing: 0.7,
      thinning: 0.8
    }
  },
  {
    id: "fineliner",
    label: "فاین‌لاینر",
    description: "خطوط باریک و یکنواخت",
    Icon: PenLine,
    defaultWidth: 1.8,
    style: {
      tool: "fineliner",
      opacity: 0.95,
      smoothing: 0.8,
      thinning: 0.05
    }
  },
  {
    id: "mechanical-pencil",
    label: "مداد نوکی",
    description: "خطوط ظریف",
    Icon: Edit3,
    defaultWidth: 2,
    style: {
      tool: "mechanical-pencil",
      opacity: 0.72,
      smoothing: 0.72,
      thinning: 0.25
    }
  },
  {
    id: "soft-pencil",
    label: "مداد نرم",
    description: "طرح و طراحی آزاد",
    Icon: Pencil,
    defaultWidth: 4,
    style: {
      tool: "soft-pencil",
      opacity: 0.58,
      smoothing: 0.55,
      thinning: 0.45
    }
  },
  {
    id: "brush",
    label: "قلم‌مو",
    description: "خطوط ضخیم هنری",
    Icon: Brush,
    defaultWidth: 8,
    style: {
      tool: "brush",
      opacity: 0.9,
      smoothing: 0.75,
      thinning: 0.75
    }
  },
  {
    id: "marker",
    label: "ماژیک",
    description: "خطوط پررنگ",
    Icon: Paintbrush,
    defaultWidth: 13,
    style: {
      tool: "marker",
      opacity: 0.64,
      smoothing: 0.8,
      thinning: 0.08
    }
  },
  {
    id: "highlighter",
    label: "هایلایتر",
    description: "برجسته‌سازی متن و نوشته",
    Icon: Highlighter,
    defaultWidth: 23,
    style: {
      tool: "highlighter",
      opacity: 0.26,
      smoothing: 0.85,
      thinning: 0
    }
  },
  {
    id: "calligraphy",
    label: "خوشنویسی",
    description: "خطوط متغیر و هنری",
    Icon: Minus,
    defaultWidth: 6,
    style: {
      tool: "calligraphy",
      opacity: 1,
      smoothing: 0.85,
      thinning: 0.9
    }
  },
  {
    id: "neon-pen",
    label: "قلم نئونی",
    description: "خطوط نورانی",
    Icon: Sparkles,
    defaultWidth: 4,
    style: {
      tool: "neon-pen",
      opacity: 0.96,
      smoothing: 0.75,
      thinning: 0.3
    }
  }
];

export function getInkToolPreset(
  tool: InkTool
): InkToolPreset {
  return (
    inkToolPresets.find((item) => item.id === tool) ??
    inkToolPresets[0]
  );
}