import type {
  TimelineColorId,
  TimelineDesignId
} from "../models/timeline.types";

export interface TimelineDesign {
  id: TimelineDesignId;
  label: string;
}

export interface TimelinePalette {
  id: TimelineColorId;
  label: string;
  accent: string;
  rail: string;
  surface: string;
  border: string;
  text: string;
  muted: string;
}

export const TIMELINE_DESIGNS: TimelineDesign[] = [
  { id: "classic", label: "کلاسیک" },
  { id: "soft", label: "نرم" },
  { id: "minimal", label: "مینیمال" },
  { id: "outline", label: "خطی" },
  { id: "glass", label: "شیشه‌ای" },
  { id: "shadow", label: "سایه‌دار" },
  { id: "gradient", label: "گرادیانی" },
  { id: "double", label: "حاشیه دوگانه" },
  { id: "compact", label: "فشرده" },
  { id: "card", label: "کارتی" },
  { id: "pill", label: "کپسولی" },
  { id: "ticket", label: "بلیتی" },
  { id: "neon", label: "نئونی" },
  { id: "academic", label: "دانشگاهی" },
  { id: "dashed", label: "خط‌چین" },
  { id: "ribbon", label: "روبان" },
  { id: "elegant", label: "ظریف" },
  { id: "contrast", label: "پرکنتراست" },
  { id: "modern", label: "مدرن" },
  { id: "timeline", label: "رویدادمحور" }
];

const PALETTE_VALUES: Array<
  [
    TimelineColorId,
    string,
    string,
    string,
    string,
    string,
    string,
    string
  ]
> = [
  ["violet", "بنفش", "#7058D8", "#D9D1F8", "#F5F2FF", "#D8D0F0", "#34285F", "#786E91"],
  ["ocean", "اقیانوسی", "#2587AE", "#B6DFED", "#F0FAFD", "#C6E5EF", "#214A5B", "#6C8791"],
  ["mint", "نعنایی", "#299879", "#B6E6D6", "#F0FBF6", "#C5E8DB", "#245545", "#6C8C7D"],
  ["coral", "مرجانی", "#D96E61", "#F0C1B8", "#FFF5F2", "#F0D0C9", "#693B36", "#94736E"],
  ["amber", "کهربایی", "#B68022", "#EED8A8", "#FFF9EC", "#EBDDBD", "#604A25", "#908064"],
  ["slate", "خاکستری", "#607184", "#C7D0DA", "#F4F7FA", "#D4DCE4", "#374654", "#788692"],
  ["rose", "رز", "#BE648D", "#EBC1D3", "#FFF5F9", "#EBD0DC", "#65364C", "#967487"],
  ["indigo", "نیلی", "#536DBB", "#C0CAEC", "#F3F5FF", "#D1D8F0", "#34416D", "#75809F"],
  ["emerald", "زمردی", "#388A5C", "#C0E0CC", "#F3FBF5", "#CFE5D5", "#315440", "#748B7A"],
  ["mono", "تک‌رنگ", "#555B64", "#C9CDD2", "#F7F7F7", "#D8DADD", "#34373B", "#777B80"],
  ["berry", "توتی", "#9C4F78", "#E5BDD3", "#FCF4F9", "#E8CDDC", "#59334A", "#896D7D"],
  ["sky", "آسمانی", "#438BC9", "#C0DDF5", "#F2F9FF", "#D1E4F4", "#315576", "#72899D"],
  ["lavender", "اسطوخودوسی", "#8B69B5", "#DCCCED", "#FAF6FF", "#E2D6ED", "#51406D", "#877995"],
  ["forest", "جنگلی", "#628449", "#D2E0C1", "#F7FAF1", "#DCE6CE", "#435538", "#7E8C6E"],
  ["sunset", "غروب", "#D7793E", "#F2C9AA", "#FFF7F0", "#F1D8C5", "#70462F", "#987A68"],
  ["aqua", "فیروزه‌ای", "#278E91", "#B5E2DF", "#F0FBFA", "#C5E6E3", "#28595A", "#6F8F8E"],
  ["plum", "آلویی", "#825593", "#D8C2E0", "#FAF5FC", "#E1D2E8", "#533C60", "#85768A"],
  ["graphite", "گرافیتی", "#515A65", "#C2C9D0", "#F3F5F7", "#D2D7DC", "#303942", "#737C84"],
  ["lemon", "لیمویی", "#92902F", "#E3E1A5", "#FFFEEF", "#E8E6BF", "#555327", "#8A885D"],
  ["ruby", "یاقوتی", "#B5485C", "#E9BFC6", "#FFF5F6", "#EBD0D4", "#67313B", "#97747A"],
  ["teal", "سبزآبی", "#147D78", "#B2DCD9", "#F0F9F8", "#C9E2E0", "#28504E", "#6B8582"],
  ["navy", "سرمه‌ای", "#365C91", "#BFCFE4", "#F2F6FC", "#D0DCEB", "#2C405A", "#728196"],
  ["cherry", "آلبالویی", "#A63F64", "#E7BBCB", "#FFF4F7", "#EAD0D9", "#5F3040", "#916D78"],
  ["peach", "هلویی", "#D17855", "#F2CBB9", "#FFF7F2", "#F0D9CE", "#704636", "#98796B"],
  ["olive", "زیتونی", "#737A36", "#D8DDB0", "#FAFBEF", "#E1E4C5", "#4C512A", "#858766"],
  ["turquoise", "لاجوردی", "#168A9E", "#B7E0E7", "#F0FAFC", "#CBE7EC", "#26525B", "#6E8990"],
  ["magenta", "سرخابی", "#B23E9A", "#E9B9DF", "#FFF4FD", "#EBD0E5", "#612D55", "#946D8B"],
  ["ice", "یخی", "#5F91A9", "#C5DFE9", "#F4FBFD", "#D2E5EC", "#3B5968", "#778D96"],
  ["bronze", "برنزی", "#987044", "#E0CBAE", "#FBF7F0", "#E7D9C5", "#5F4931", "#897A67"],
  ["orchid", "ارکیده‌ای", "#9A5EAD", "#E0C5E7", "#FCF6FE", "#E8D6EC", "#593A65", "#88778E"]
];

export const TIMELINE_PALETTES: TimelinePalette[] =
  PALETTE_VALUES.map(
    ([
      id,
      label,
      accent,
      rail,
      surface,
      border,
      text,
      muted
    ]) => ({
      id,
      label,
      accent,
      rail,
      surface,
      border,
      text,
      muted
    })
  );

export function getTimelinePalette(
  colorId: TimelineColorId
): TimelinePalette {
  return TIMELINE_PALETTES.find(
    (palette) => palette.id === colorId
  ) ?? TIMELINE_PALETTES[0];
}
