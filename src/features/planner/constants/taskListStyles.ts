import type {
  TaskListColorId,
  TaskListColorFamily,
  TaskListColorShade,
  TaskListDesignId
} from "../models/taskList.types";

export interface TaskListDesign {
  id: TaskListDesignId;
  label: string;
}

export const TASK_LIST_DESIGNS: readonly TaskListDesign[] = [
  { id: "minimal", label: "مینیمال" },
  { id: "outline", label: "دورخط" },
  { id: "soft", label: "نرم" },
  { id: "solid", label: "یکدست" },
  { id: "glass", label: "شیشه‌ای" },
  { id: "elevated", label: "برجسته" },
  { id: "dashed", label: "خط‌چین" },
  { id: "double", label: "دورخط دوبل" },
  { id: "top-accent", label: "نوار بالا" },
  { id: "side-accent", label: "نوار کناری" },
  { id: "striped", label: "راه‌راه" },
  { id: "gradient", label: "گرادیانی" },
  { id: "pill", label: "کپسولی" },
  { id: "compact", label: "فشرده" },
  { id: "card", label: "کارتی" },
  { id: "neon", label: "نئونی" },
  { id: "inset", label: "فرورفته" },
  { id: "underline", label: "خط زیر" },
  { id: "ticket", label: "بلیت" },
  { id: "paper", label: "کاغذی" }
];

interface ColorFamily {
  id: TaskListColorFamily;
  label: string;
  hue: number;
}

interface ColorShade {
  id: TaskListColorShade;
  label: string;
  lightness: number;
}

const COLOR_FAMILIES: readonly ColorFamily[] = [
  { id: "rose", label: "رز", hue: 340 },
  { id: "coral", label: "مرجانی", hue: 8 },
  { id: "orange", label: "نارنجی", hue: 25 },
  { id: "amber", label: "کهربایی", hue: 45 },
  { id: "lime", label: "لیمویی", hue: 82 },
  { id: "mint", label: "نعنایی", hue: 145 },
  { id: "teal", label: "فیروزه‌ای", hue: 175 },
  { id: "sky", label: "آسمانی", hue: 200 },
  { id: "blue", label: "آبی", hue: 225 },
  { id: "violet", label: "بنفش", hue: 270 }
];

const COLOR_SHADES: readonly ColorShade[] = [
  { id: "mist", label: "مه‌آلود", lightness: 97 },
  { id: "light", label: "روشن", lightness: 93 },
  { id: "soft", label: "ملایم", lightness: 89 },
  { id: "bright", label: "پررنگ", lightness: 84 },
  { id: "deep", label: "عمیق", lightness: 78 }
];

export interface TaskListColor {
  id: TaskListColorId;
  label: string;
  hue: number;
  lightness: number;
  surface: string;
  border: string;
  accent: string;
  foreground: string;
  mutedSurface: string;
}

export const TASK_LIST_COLORS: readonly TaskListColor[] =
  COLOR_FAMILIES.flatMap((family) =>
    COLOR_SHADES.map((shade) => ({
      id: `${family.id}-${shade.id}` as TaskListColorId,
      label: `${family.label} ${shade.label}`,
      hue: family.hue,
      lightness: shade.lightness,
      surface: `hsl(${family.hue} 74% ${shade.lightness}%)`,
      border: `hsl(${family.hue} 55% ${shade.lightness - 13}%)`,
      accent: `hsl(${family.hue} 70% 40%)`,
      foreground: "#28243e",
      mutedSurface: `hsl(${family.hue} 62% ${Math.min(98, shade.lightness + 1)}%)`
    }))
  );

export interface TaskListTheme {
  surface: string;
  border: string;
  accent: string;
  foreground: string;
  mutedSurface: string;
}

export function getTaskListTheme(
  colorId: TaskListColorId
): TaskListTheme {
  const color = TASK_LIST_COLORS.find(
    (option) => option.id === colorId
  );

  if (!color) {
    throw new Error(`Unknown task list color: ${colorId}`);
  }

  return color;
}
