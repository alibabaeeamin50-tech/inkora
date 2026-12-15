
import type {
  TableDesignId,
  TableColorId
} from "../models/table.types";

export interface TableDesign {
  id: TableDesignId;
  label: string;
  description: string;
}

export interface TableColorTheme {
  id: TableColorId;
  label: string;
  header: string;
  surface: string;
  alternate: string;
  border: string;
  text: string;
  accent: string;
}

export const TABLE_DESIGNS: TableDesign[] = [
  {
    id: "classic",
    label: "کلاسیک",
    description: "جدول رسمی با سربرگ مشخص"
  },
  {
    id: "minimal",
    label: "مینیمال",
    description: "خطوط ساده و کم‌رنگ"
  },
  {
    id: "striped",
    label: "راه‌راه",
    description: "رنگ متناوب ردیف‌ها"
  },
  {
    id: "bordered",
    label: "کادربندی",
    description: "مرزبندی کامل سلول‌ها"
  },
  {
    id: "rounded",
    label: "گرد",
    description: "ظاهر نرم و مدرن"
  },
  {
    id: "academic",
    label: "دانشگاهی",
    description: "مناسب یادداشت‌های درسی"
  },
  {
    id: "modern",
    label: "مدرن",
    description: "سربرگ برجسته و ساده"
  },
  {
    id: "compact",
    label: "فشرده",
    description: "تراکم بیشتر اطلاعات"
  },
  {
    id: "colorful",
    label: "رنگی",
    description: "تأکید بصری بر سربرگ"
  },
  {
    id: "elegant",
    label: "ظریف",
    description: "خطوط ظریف و فضای باز"
  }
];

export const TABLE_COLOR_THEMES: TableColorTheme[] = [
  {
    id: "violet",
    label: "بنفش",
    header: "#6F61C8",
    surface: "#FFFFFF",
    alternate: "#F3F0FF",
    border: "#DCD6F2",
    text: "#332D4B",
    accent: "#8A7BE0"
  },
  {
    id: "ocean",
    label: "اقیانوسی",
    header: "#367D9A",
    surface: "#FFFFFF",
    alternate: "#EAF5F9",
    border: "#C7E0E9",
    text: "#254452",
    accent: "#54A4C3"
  },
  {
    id: "mint",
    label: "نعنایی",
    header: "#398F7A",
    surface: "#FFFFFF",
    alternate: "#EAF7F2",
    border: "#C8E8DC",
    text: "#285448",
    accent: "#65BFA4"
  },
  {
    id: "coral",
    label: "مرجانی",
    header: "#D47778",
    surface: "#FFFFFF",
    alternate: "#FFF1EF",
    border: "#F0D4D0",
    text: "#654040",
    accent: "#E79A90"
  },
  {
    id: "amber",
    label: "کهربایی",
    header: "#B88938",
    surface: "#FFFFFF",
    alternate: "#FBF5E8",
    border: "#EADDBD",
    text: "#5B4829",
    accent: "#D2AB60"
  },
  {
    id: "slate",
    label: "خاکستری",
    header: "#657184",
    surface: "#FFFFFF",
    alternate: "#F0F2F5",
    border: "#D9DEE5",
    text: "#374151",
    accent: "#8D9BAD"
  },
  {
    id: "rose",
    label: "رز",
    header: "#AD668C",
    surface: "#FFFFFF",
    alternate: "#FAEFF5",
    border: "#EAD1DF",
    text: "#594052",
    accent: "#CF91B2"
  },
  {
    id: "indigo",
    label: "نیلی",
    header: "#465DA5",
    surface: "#FFFFFF",
    alternate: "#EDF0FA",
    border: "#D0D8F0",
    text: "#303C60",
    accent: "#7187CA"
  },
  {
    id: "emerald",
    label: "زمردی",
    header: "#35836B",
    surface: "#FFFFFF",
    alternate: "#EAF5EF",
    border: "#C8E2D4",
    text: "#294D40",
    accent: "#65AA8E"
  },
  {
    id: "mono",
    label: "تک‌رنگ",
    header: "#454545",
    surface: "#FFFFFF",
    alternate: "#F3F3F3",
    border: "#D8D8D8",
    text: "#303030",
    accent: "#858585"
  }
];

export function getTableDesign(
  id: TableDesignId
): TableDesign {
  return TABLE_DESIGNS.find(
    (item) => item.id === id
  ) ?? TABLE_DESIGNS[0];
}

export function getTableColorTheme(
  id: TableColorId
): TableColorTheme {
  return TABLE_COLOR_THEMES.find(
    (item) => item.id === id
  ) ?? TABLE_COLOR_THEMES[0];
}
