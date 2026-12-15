
import type {
  TreeDiagramDesignId,
  TreeDiagramColorId,
  
} from "../models/treeDiagram.types";



export {
  DEFAULT_TREE_SETTINGS
} from "../models/treeDiagram.types";

export interface TreeDiagramDesign {
  id: TreeDiagramDesignId;
  label: string;
}

export interface TreeDiagramPalette {
  id: TreeDiagramColorId;
  label: string;

  nodeBackground: string;
  nodeBorder: string;
  nodeText: string;

  connector: string;
  branchBackground: string;

  accent: string;
  shadow: string;
}

export const TREE_DESIGNS: TreeDiagramDesign[] = [
  { id: "classic", label: "کلاسیک" },
  { id: "rounded", label: "گوشه‌گرد" },
  { id: "pill", label: "کپسولی" },
  { id: "outline", label: "بدون زمینه" },
  { id: "glass", label: "شیشه‌ای" },
  { id: "shadow", label: "سایه‌دار" },
  { id: "flat", label: "تخت" },
  { id: "gradient", label: "گرادیانی" },
  { id: "double", label: "حاشیه دوگانه" },
  { id: "soft", label: "نرم" },
  { id: "sharp", label: "هندسی" },
  { id: "minimal", label: "مینیمال" },
  { id: "academic", label: "دانشگاهی" },
  { id: "neon", label: "نئونی" },
  { id: "card", label: "کارتی" },
  { id: "ribbon", label: "روبان" },
  { id: "badge", label: "نشان" },
  { id: "compact", label: "فشرده" },
  { id: "elegant", label: "ظریف" },
  { id: "pastel", label: "پاستلی" }
];

export const TREE_PALETTES: TreeDiagramPalette[] = [
  {
    id: "violet",
    label: "بنفش",
    nodeBackground: "#F1EDFF",
    nodeBorder: "#8B7CE0",
    nodeText: "#40356E",
    connector: "#8978CD",
    branchBackground: "#FAF8FF",
    accent: "#695CFA",
    shadow: "rgba(105, 92, 250, .12)"
  },
  {
    id: "ocean",
    label: "اقیانوسی",
    nodeBackground: "#E8F5FA",
    nodeBorder: "#62A7C4",
    nodeText: "#28566B",
    connector: "#5797B4",
    branchBackground: "#F5FBFD",
    accent: "#3489AD",
    shadow: "rgba(52, 137, 173, .13)"
  },
  {
    id: "mint",
    label: "نعنایی",
    nodeBackground: "#E7F7F1",
    nodeBorder: "#68BDA3",
    nodeText: "#285B4D",
    connector: "#64AA96",
    branchBackground: "#F5FCF8",
    accent: "#43A58B",
    shadow: "rgba(67, 165, 139, .13)"
  },
  {
    id: "coral",
    label: "مرجانی",
    nodeBackground: "#FFF0ED",
    nodeBorder: "#E59A8F",
    nodeText: "#75413D",
    connector: "#CE8278",
    branchBackground: "#FFFAF8",
    accent: "#E47D70",
    shadow: "rgba(228, 125, 112, .12)"
  },
  {
    id: "amber",
    label: "کهربایی",
    nodeBackground: "#FBF2DF",
    nodeBorder: "#D6B16B",
    nodeText: "#685027",
    connector: "#BB9650",
    branchBackground: "#FFFCF4",
    accent: "#C99B46",
    shadow: "rgba(201, 155, 70, .13)"
  },
  {
    id: "slate",
    label: "خاکستری",
    nodeBackground: "#EEF1F5",
    nodeBorder: "#A1ADBB",
    nodeText: "#414E5D",
    connector: "#8794A4",
    branchBackground: "#FAFBFC",
    accent: "#788899",
    shadow: "rgba(120, 136, 153, .12)"
  },
  {
    id: "rose",
    label: "رز",
    nodeBackground: "#F9ECF3",
    nodeBorder: "#D69AB9",
    nodeText: "#71415B",
    connector: "#B87A9C",
    branchBackground: "#FEF8FB",
    accent: "#C57FA2",
    shadow: "rgba(197, 127, 162, .13)"
  },
  {
    id: "indigo",
    label: "نیلی",
    nodeBackground: "#EBEFFB",
    nodeBorder: "#8294D0",
    nodeText: "#34436F",
    connector: "#7185BE",
    branchBackground: "#F8F9FE",
    accent: "#6278BC",
    shadow: "rgba(98, 120, 188, .13)"
  },
  {
    id: "emerald",
    label: "زمردی",
    nodeBackground: "#E7F5ED",
    nodeBorder: "#6EAD89",
    nodeText: "#305A41",
    connector: "#659B7C",
    branchBackground: "#F5FBF6",
    accent: "#4B946B",
    shadow: "rgba(75, 148, 107, .12)"
  },
  {
    id: "mono",
    label: "تک‌رنگ",
    nodeBackground: "#EEEEEE",
    nodeBorder: "#929292",
    nodeText: "#363636",
    connector: "#777777",
    branchBackground: "#FFFFFF",
    accent: "#565656",
    shadow: "rgba(0, 0, 0, .10)"
  },
  {
    id: "berry",
    label: "توتی",
    nodeBackground: "#F6EAF2",
    nodeBorder: "#C486A9",
    nodeText: "#66354F",
    connector: "#A96E91",
    branchBackground: "#FCF7FA",
    accent: "#A94D7B",
    shadow: "rgba(169, 77, 123, .12)"
  },
  {
    id: "sky",
    label: "آسمانی",
    nodeBackground: "#EAF4FF",
    nodeBorder: "#86B4E7",
    nodeText: "#315477",
    connector: "#6B9BCD",
    branchBackground: "#F8FBFF",
    accent: "#5894D0",
    shadow: "rgba(88, 148, 208, .13)"
  },
  {
    id: "lavender",
    label: "اسطوخودوسی",
    nodeBackground: "#F2EDFA",
    nodeBorder: "#B19BD9",
    nodeText: "#574574",
    connector: "#9982C5",
    branchBackground: "#FBF9FE",
    accent: "#9677C4",
    shadow: "rgba(150, 119, 196, .12)"
  },
  {
    id: "forest",
    label: "جنگلی",
    nodeBackground: "#EAF1E5",
    nodeBorder: "#91AD7C",
    nodeText: "#43563A",
    connector: "#82996F",
    branchBackground: "#F8FAF5",
    accent: "#76935D",
    shadow: "rgba(118, 147, 93, .13)"
  },
  {
    id: "sunset",
    label: "غروب",
    nodeBackground: "#FFF0E4",
    nodeBorder: "#E4A274",
    nodeText: "#794C32",
    connector: "#C9895E",
    branchBackground: "#FFFAF6",
    accent: "#DA8955",
    shadow: "rgba(218, 137, 85, .12)"
  },
  {
    id: "aqua",
    label: "آبی فیروزه‌ای",
    nodeBackground: "#E3F6F4",
    nodeBorder: "#67BDB6",
    nodeText: "#285E5A",
    connector: "#5AA9A2",
    branchBackground: "#F4FCFA",
    accent: "#3DA39B",
    shadow: "rgba(61, 163, 155, .13)"
  },
  {
    id: "plum",
    label: "آلویی",
    nodeBackground: "#F1EAF5",
    nodeBorder: "#B18BC5",
    nodeText: "#59436A",
    connector: "#9978AD",
    branchBackground: "#FAF7FC",
    accent: "#9669AD",
    shadow: "rgba(150, 105, 173, .13)"
  },
  {
    id: "graphite",
    label: "گرافیتی",
    nodeBackground: "#E8E9EC",
    nodeBorder: "#828892",
    nodeText: "#333943",
    connector: "#737B86",
    branchBackground: "#F8F9FA",
    accent: "#656E7B",
    shadow: "rgba(101, 110, 123, .13)"
  },
  {
    id: "lemon",
    label: "لیمویی",
    nodeBackground: "#F7F6D9",
    nodeBorder: "#C5C16B",
    nodeText: "#625F2E",
    connector: "#AAA34F",
    branchBackground: "#FFFEEF",
    accent: "#AFA640",
    shadow: "rgba(175, 166, 64, .13)"
  },
  {
    id: "ruby",
    label: "یاقوتی",
    nodeBackground: "#F9E9EB",
    nodeBorder: "#CE818E",
    nodeText: "#6B3540",
    connector: "#B36F7B",
    branchBackground: "#FFF8F9",
    accent: "#B94D63",
    shadow: "rgba(185, 77, 99, .13)"
  }
];



export function getTreePalette(
  id: TreeDiagramColorId
): TreeDiagramPalette {
  return TREE_PALETTES.find(
    (palette) => palette.id === id
  ) ?? TREE_PALETTES[0];
}
