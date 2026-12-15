import type {
  PageBackgroundType
} from "../../documents/models/document.types";

export type PageBackgroundPattern =
  Exclude<PageBackgroundType, "image">;

export const PAGE_BACKGROUND_PATTERNS: Array<{
  id: PageBackgroundPattern;
  label: string;
  description: string;
}> = [
  {
    id: "plain",
    label: "ساده",
    description: "بدون خط و الگو"
  },
  {
    id: "ruled",
    label: "خط‌دار",
    description: "مناسب نوشتن متن"
  },
  {
    id: "grid",
    label: "شطرنجی",
    description: "مناسب رسم و محاسبات"
  },
  {
    id: "dots",
    label: "نقطه‌ای",
    description: "مناسب طراحی و یادداشت"
  },
  {
    id: "rounded-squares",
    label: "مربع‌های پراکنده",
    description: "مربع‌های کوچک با گوشه‌های گرد"
  },
  {
    id: "soft-circles",
    label: "دایره‌های نرم",
    description: "دایره‌های توخالی و خلوت"
  },
  {
    id: "waves",
    label: "موج آرام",
    description: "خطوط منحنی و پیوسته"
  },
  {
    id: "diagonal-dashes",
    label: "خط‌های مورب",
    description: "خطوط کوتاه با زاویه ملایم"
  },
  {
    id: "hexagons",
    label: "شش‌ضلعی",
    description: "شبکه هندسی شش‌ضلعی"
  },
  {
    id: "diamonds",
    label: "لوزی‌های منظم",
    description: "شبکه لوزی‌های ظریف"
  },
  {
    id: "corner-frame",
    label: "قاب گوشه‌ای",
    description: "نشانه‌های هندسی در گوشه‌های صفحه"
  },
  {
    id: "arches",
    label: "طاق‌های مینیمال",
    description: "قوس‌های تکرارشونده"
  },
  {
    id: "confetti",
    label: "نقطه و خط",
    description: "ترکیب نقطه‌ها و خط‌های کوتاه"
  },
  {
    id: "isometric-cubes",
    label: "مکعب ایزومتریک",
    description: "شبکه مکعب‌های سه‌بعدی"
  }
];

export const PAGE_BACKGROUND_COLORS = [
  "#FFFFFF",
  "#FFFDF7",
  "#F8F5EC",
  "#F2EFE6",
  "#EDEAE0",
  "#F7F1E8",
  "#FFF0D9",
  "#FCE8D8",
  "#FFF0F0",
  "#FCE4EC",
  "#F7E9F7",
  "#F0E9FF",
  "#EAE8FF",
  "#E9F0FF",
  "#E5F4FF",
  "#E6FAFF",
  "#E7F7F2",
  "#E8F5E9",
  "#F0F7DF",
  "#F8F4D9",
  "#FFF8DC",
  "#F1F1F1",
  "#E8E8EC",
  "#20213D"
] as const;