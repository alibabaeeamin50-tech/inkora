import type {
  RoadmapColorId,
  RoadmapDesignId
} from "../models/roadmap.types";

export interface RoadmapPalette {
  id: RoadmapColorId;
  label: string;
  stroke: string;
  surface: string;
}

export const ROADMAP_PALETTES: RoadmapPalette[] = [
  { id: "violet", label: "بنفش", stroke: "#7657E8", surface: "#EEE9FF" },
  { id: "ocean", label: "اقیانوسی", stroke: "#1687B8", surface: "#DDF5FF" },
  { id: "mint", label: "نعنایی", stroke: "#1E9B76", surface: "#DFF8EF" },
  { id: "coral", label: "مرجانی", stroke: "#E65D62", surface: "#FFE7E5" },
  { id: "amber", label: "کهربایی", stroke: "#D88A12", surface: "#FFF1D1" },
  { id: "slate", label: "سربی", stroke: "#53657A", surface: "#E8EDF2" },
  { id: "rose", label: "رز", stroke: "#D94682", surface: "#FFE2EF" },
  { id: "indigo", label: "نیلی", stroke: "#4457D8", surface: "#E4E8FF" },
  { id: "emerald", label: "زمردی", stroke: "#15966B", surface: "#DDF7EA" },
  { id: "mono", label: "تک‌رنگ", stroke: "#30343B", surface: "#E7E8EA" }
];

export interface RoadmapDesign {
  id: RoadmapDesignId;
  label: string;
  width: number;
  dashArray?: string;
  arrow: boolean;
  double: boolean;
  glow: boolean;
}

export const ROADMAP_DESIGNS: RoadmapDesign[] = [
  { id: "classic", label: "کلاسیک", width: 3, arrow: false, double: false, glow: false },
  { id: "dashed", label: "خط‌چین", width: 3, dashArray: "10 7", arrow: true, double: false, glow: false },
  { id: "dotted", label: "نقطه‌ای", width: 3, dashArray: "1 8", arrow: false, double: false, glow: false },
  { id: "bold", label: "پررنگ", width: 6, arrow: true, double: false, glow: false },
  { id: "double", label: "دولایه", width: 5, arrow: true, double: true, glow: false },
  { id: "glow", label: "درخشان", width: 4, arrow: true, double: false, glow: true },
  { id: "minimal", label: "مینیمال", width: 2, arrow: false, double: false, glow: false },
  { id: "soft", label: "نرم", width: 8, arrow: true, double: false, glow: false },
  { id: "arrow", label: "پیکان‌دار", width: 3, arrow: true, double: false, glow: false },
  { id: "dash-dot", label: "خط‌ونقطه", width: 3, dashArray: "11 5 2 5", arrow: true, double: false, glow: false }
];

export function getRoadmapPalette(id: RoadmapColorId): RoadmapPalette {
  return ROADMAP_PALETTES.find((palette) => palette.id === id) ??
    ROADMAP_PALETTES[0];
}

export function getRoadmapDesign(id: RoadmapDesignId): RoadmapDesign {
  return ROADMAP_DESIGNS.find((design) => design.id === id) ??
    ROADMAP_DESIGNS[0];
}
