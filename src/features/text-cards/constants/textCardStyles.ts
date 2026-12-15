import type {
  TextCardColorId,
  TextCardTemplateId
} from "../../documents/models/element.types";

export interface TextCardTemplate {
  id: TextCardTemplateId;
  label: string;
}

export interface TextCardColor {
  id: Exclude<TextCardColorId, "transparent">;
  label: string;
  surface: string;
  border: string;
  accent: string;
  foreground: string;
}

export const TEXT_CARD_TEMPLATES: readonly TextCardTemplate[] = [
  { id: "minimal", label: "مینیمال" },
  { id: "outline", label: "خطی" },
  { id: "soft", label: "نرم" },
  { id: "top-accent", label: "نوار بالا" },
  { id: "side-accent", label: "نوار کناری" },
  { id: "dashed", label: "نقطه‌چین" },
  { id: "quote", label: "نقل‌قول" },
  { id: "underline", label: "خط زیر" },
  { id: "elevated", label: "سایه‌دار" },
  { id: "glass", label: "شیشه‌ای" }
];

export const TEXT_CARD_COLORS: readonly TextCardColor[] = [
  {
    id: "violet",
    label: "بنفش",
    surface: "#F4F0FF",
    border: "#D8CCFF",
    accent: "#695CFA",
    foreground: "#35276F"
  },
  {
    id: "ocean",
    label: "اقیانوسی",
    surface: "#EAF7FF",
    border: "#B9DFF5",
    accent: "#1687C4",
    foreground: "#174263"
  },
  {
    id: "mint",
    label: "نعنایی",
    surface: "#E9F8F1",
    border: "#B9E6D0",
    accent: "#18966B",
    foreground: "#174D3D"
  },
  {
    id: "coral",
    label: "مرجانی",
    surface: "#FFF0EB",
    border: "#F6C8B9",
    accent: "#E56F52",
    foreground: "#71382D"
  },
  {
    id: "amber",
    label: "کهربایی",
    surface: "#FFF7DF",
    border: "#F0D98F",
    accent: "#C58A15",
    foreground: "#62460F"
  },
  {
    id: "slate",
    label: "خاکستری",
    surface: "#F0F2F6",
    border: "#CDD3DE",
    accent: "#667085",
    foreground: "#303743"
  },
  {
    id: "rose",
    label: "رز",
    surface: "#FFF0F5",
    border: "#F2C6D7",
    accent: "#D64E82",
    foreground: "#6A2D48"
  },
  {
    id: "indigo",
    label: "نیلی",
    surface: "#EEF0FF",
    border: "#C9CEFF",
    accent: "#5865D9",
    foreground: "#30376F"
  },
  {
    id: "emerald",
    label: "زمردی",
    surface: "#EAF8F7",
    border: "#B9E4DF",
    accent: "#168A80",
    foreground: "#174B47"
  },
  {
    id: "mono",
    label: "خنثی",
    surface: "#F7F7F7",
    border: "#DADADA",
    accent: "#737373",
    foreground: "#303030"
  }
];

export interface TextCardTheme {
  surface: string;
  border: string;
  accent: string;
  foreground: string;
}

export function getTextCardTheme(
  colorId: TextCardColorId
): TextCardTheme {
  if (colorId === "transparent") {
    const baseColor = TEXT_CARD_COLORS[0];

    return {
      ...baseColor,
      surface: "transparent"
    };
  }

  const color = TEXT_CARD_COLORS.find(
    (option) => option.id === colorId
  );

  if (!color) {
    throw new Error(`Unknown text card color: ${colorId}`);
  }

  return color;
}
