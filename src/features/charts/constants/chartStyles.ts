import type {
  ChartColorId,
  ChartDesignId,
  ChartTypeId
} from "../models/chart.types";

export interface ChartTypeOption {
  id: ChartTypeId;
  label: string;
  group: string;
}

export interface ChartDesignOption {
  id: ChartDesignId;
  label: string;
}

export interface ChartPalette {
  id: ChartColorId;
  label: string;
  colors: string[];
  surface: string;
  border: string;
  text: string;
  grid: string;
}

export const CHART_TYPES: ChartTypeOption[] = [
  { id: "bar", label: "ستونی", group: "مقایسه‌ای" },
  { id: "horizontal-bar", label: "میله‌ای افقی", group: "مقایسه‌ای" },
  { id: "grouped-bar", label: "ستونی گروهی", group: "مقایسه‌ای" },
  { id: "stacked-bar", label: "ستونی انباشته", group: "مقایسه‌ای" },
  { id: "percent-stacked-bar", label: "انباشته درصدی", group: "مقایسه‌ای" },
  { id: "line", label: "خطی", group: "روند" },
  { id: "area", label: "سطحی", group: "روند" },
  { id: "stacked-area", label: "سطحی انباشته", group: "روند" },
  { id: "pie", label: "دایره‌ای", group: "ترکیبی و سهم" },
  { id: "donut", label: "حلقه‌ای", group: "ترکیبی و سهم" },
  { id: "radar", label: "راداری", group: "ترکیبی و سهم" },
  { id: "radial-bar", label: "میله‌ای شعاعی", group: "ترکیبی و سهم" },
  { id: "scatter", label: "پراکندگی", group: "تحلیلی" },
  { id: "bubble", label: "حبابی", group: "تحلیلی" },
  { id: "composed", label: "ترکیبی ستون و خط", group: "تحلیلی" },
  { id: "waterfall", label: "آبشاری", group: "تحلیلی" },
  { id: "funnel", label: "قیفی", group: "تحلیلی" },
  { id: "treemap", label: "درختی مستطیلی", group: "تحلیلی" },
  { id: "population-pyramid", label: "هرم مقایسه‌ای", group: "مقایسه‌ای" },
  { id: "lollipop", label: "آب‌نباتی", group: "روند" }
];

export const CHART_DESIGNS: ChartDesignOption[] = [
  { id: "classic", label: "کلاسیک" },
  { id: "minimal", label: "مینیمال" },
  { id: "soft", label: "نرم" },
  { id: "outline", label: "خطی" },
  { id: "glass", label: "شیشه‌ای" },
  { id: "elevated", label: "برجسته" },
  { id: "dashed", label: "خط‌چین" },
  { id: "double", label: "حاشیه دوگانه" },
  { id: "top-accent", label: "نوار بالا" },
  { id: "side-accent", label: "نوار کناری" },
  { id: "striped", label: "راه‌راه" },
  { id: "gradient", label: "گرادیانی" },
  { id: "pill", label: "کپسولی" },
  { id: "compact", label: "فشرده" },
  { id: "card", label: "کارتی" },
  { id: "neon", label: "نئونی" },
  { id: "inset", label: "فرورفته" },
  { id: "underline", label: "زیرخط‌دار" },
  { id: "ticket", label: "بلیتی" },
  { id: "paper", label: "کاغذی" }
];

const PALETTE_BASES: Array<[ChartColorId, string, number, number]> = [
  ["violet", "بنفش", 267, 66],
  ["ocean", "اقیانوسی", 196, 66],
  ["mint", "نعنایی", 157, 56],
  ["coral", "مرجانی", 10, 70],
  ["amber", "کهربایی", 38, 72],
  ["slate", "خاکستری", 211, 24],
  ["rose", "رز", 337, 60],
  ["indigo", "نیلی", 229, 58],
  ["emerald", "زمردی", 145, 54],
  ["mono", "تک‌رنگ", 220, 0],
  ["berry", "توتی", 322, 48],
  ["sky", "آسمانی", 205, 72],
  ["lavender", "اسطوخودوسی", 276, 42],
  ["forest", "جنگلی", 92, 40],
  ["sunset", "غروب", 22, 75],
  ["aqua", "فیروزه‌ای", 177, 64],
  ["plum", "آلویی", 290, 42],
  ["graphite", "گرافیتی", 215, 15],
  ["lemon", "لیمویی", 63, 66],
  ["ruby", "یاقوتی", 350, 60],
  ["teal", "سبزآبی", 174, 50],
  ["navy", "سرمه‌ای", 218, 52],
  ["cherry", "آلبالویی", 343, 54],
  ["peach", "هلویی", 19, 62],
  ["olive", "زیتونی", 72, 42],
  ["turquoise", "لاجوردی", 187, 72],
  ["magenta", "سرخابی", 309, 64],
  ["ice", "یخی", 193, 40],
  ["bronze", "برنزی", 32, 45],
  ["orchid", "ارکیده‌ای", 286, 55]
];

function hsl(hue: number, saturation: number, lightness: number): string {
  return `hsl(${hue} ${saturation}% ${lightness}%)`;
}

export const CHART_PALETTES: ChartPalette[] = PALETTE_BASES.map(
  ([id, label, hue, saturation]) => ({
    id,
    label,
    colors: [
      hsl(hue, saturation, 45),
      hsl((hue + 48) % 360, saturation, 48),
      hsl((hue + 102) % 360, saturation, 43),
      hsl((hue + 166) % 360, saturation, 47),
      hsl((hue + 226) % 360, saturation, 48)
    ],
    surface: hsl(hue, Math.min(42, saturation), 98),
    border: hsl(hue, Math.min(40, saturation), 85),
    text: hsl(hue, Math.min(48, saturation), 24),
    grid: hsl(hue, Math.min(20, saturation), 88)
  })
);

export function getChartPalette(colorId?: ChartColorId): ChartPalette {
  return CHART_PALETTES.find((palette) => palette.id === colorId)
    ?? CHART_PALETTES[0];
}
