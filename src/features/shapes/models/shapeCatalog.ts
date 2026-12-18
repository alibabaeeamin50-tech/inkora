import type {
  ShapeDesignId,
  ShapeKind,
  Point
} from "../../documents/models/element.types";

export interface ShapeDefinition {
  id: ShapeKind;
  label: string;
  group: string;
}

const BASIC_SHAPES: ShapeDefinition[] = [
  { id: "rectangle", label: "مستطیل", group: "پایه" },
  { id: "square", label: "مربع", group: "پایه" },
  { id: "ellipse", label: "بیضی", group: "پایه" },
  { id: "circle", label: "دایره", group: "پایه" },
  { id: "triangle", label: "مثلث", group: "پایه" },
  { id: "triangle-equilateral", label: "مثلث متساوی‌الاضلاع", group: "پایه" },
  { id: "triangle-isosceles", label: "مثلث متساوی‌الساقین", group: "پایه" },
  { id: "triangle-right", label: "مثلث قائم‌الزاویه", group: "پایه" },
  { id: "triangle-scalene", label: "مثلث مختلف‌الاضلاع", group: "پایه" },
  { id: "rhombus", label: "لوزی", group: "چهارضلعی" },
  { id: "parallelogram", label: "متوازی‌الاضلاع", group: "چهارضلعی" },
  { id: "trapezoid", label: "ذوزنقه", group: "چهارضلعی" },
  { id: "kite", label: "بادبادک", group: "چهارضلعی" },
  { id: "quadrilateral", label: "چهارضلعی", group: "چهارضلعی" },
  { id: "pentagon", label: "پنج‌ضلعی", group: "چندضلعی" },
  { id: "hexagon", label: "شش‌ضلعی", group: "چندضلعی" },
  { id: "heptagon", label: "هفت‌ضلعی", group: "چندضلعی" },
  { id: "octagon", label: "هشت‌ضلعی", group: "چندضلعی" },
  { id: "star", label: "ستاره", group: "نمادها" },
  { id: "heart", label: "قلب", group: "نمادها" },
  { id: "cloud", label: "ابر", group: "نمادها" },
  { id: "speech-bubble", label: "گفت‌وگو", group: "نمادها" },
  { id: "moon", label: "ماه", group: "نمادها" },
  { id: "lightning", label: "صاعقه", group: "نمادها" }
];

const POLYGONS: ShapeDefinition[] = Array.from(
  { length: 28 },
  (_, index) => {
    const sides = index + 5;
    return {
      id: `polygon-${sides}` as ShapeKind,
      label: `چندضلعی ${sides} ضلعی`,
      group: "چندضلعی"
    };
  }
);

const STARS: ShapeDefinition[] = Array.from(
  { length: 14 },
  (_, index) => {
    const points = index + 4;
    return {
      id: `star-${points}` as ShapeKind,
      label: `ستاره ${points} پر`,
      group: "ستاره‌ها"
    };
  }
);

const GEARS: ShapeDefinition[] = Array.from(
  { length: 10 },
  (_, index) => {
    const teeth = index + 5;
    return {
      id: `gear-${teeth}` as ShapeKind,
      label: `چرخ‌دنده ${teeth} دندانه`,
      group: "نمادها"
    };
  }
);

const BURSTS: ShapeDefinition[] = Array.from(
  { length: 12 },
  (_, index) => {
    const points = index + 8;
    return {
      id: `burst-${points}` as ShapeKind,
      label: `انفجار ${points} پر`,
      group: "نمادها"
    };
  }
);

const CUSTOM_SHAPES: ShapeDefinition[] = [
  { id: "arrow-right", label: "پیکان راست", group: "پیکان‌ها" },
  { id: "arrow-left", label: "پیکان چپ", group: "پیکان‌ها" },
  { id: "arrow-up", label: "پیکان بالا", group: "پیکان‌ها" },
  { id: "arrow-down", label: "پیکان پایین", group: "پیکان‌ها" },
  { id: "double-arrow-horizontal", label: "پیکان دوطرفه افقی", group: "پیکان‌ها" },
  { id: "double-arrow-vertical", label: "پیکان دوطرفه عمودی", group: "پیکان‌ها" },
  { id: "chevron", label: "پیکان زاویه‌ای", group: "پیکان‌ها" },
  { id: "cross", label: "ضربدر", group: "نمادها" },
  { id: "plus", label: "به‌علاوه", group: "نمادها" },
  { id: "tag", label: "برچسب", group: "نمادها" },
  { id: "pentagon-arrow", label: "پیکان پنج‌ضلعی", group: "پیکان‌ها" },
  { id: "hexagon-arrow", label: "پیکان شش‌ضلعی", group: "پیکان‌ها" }
];

export const SHAPE_CATALOG: ShapeDefinition[] = [
  ...BASIC_SHAPES,
  ...POLYGONS,
  ...STARS,
  ...GEARS,
  ...BURSTS,
  ...CUSTOM_SHAPES
];

if (SHAPE_CATALOG.length !== 100) {
  throw new Error(`Expected 100 shape choices, found ${SHAPE_CATALOG.length}.`);
}

export const SHAPE_KINDS = SHAPE_CATALOG.map((shape) => shape.id);

export const SHAPE_DESIGNS: Array<{
  id: ShapeDesignId;
  label: string;
  fillMode: "solid" | "outline" | "soft";
  lineStyle: "solid" | "dashed" | "dotted";
  strokeScale: number;
  opacity: number;
  shadowBlur: number;
}> = [
  { id: "classic", label: "کلاسیک", fillMode: "solid", lineStyle: "solid", strokeScale: 1, opacity: 1, shadowBlur: 0 },
  { id: "soft", label: "نرم", fillMode: "soft", lineStyle: "solid", strokeScale: 1, opacity: 0.75, shadowBlur: 0 },
  { id: "outline", label: "توخالی", fillMode: "outline", lineStyle: "solid", strokeScale: 1.2, opacity: 1, shadowBlur: 0 },
  { id: "bold", label: "ضخیم", fillMode: "solid", lineStyle: "solid", strokeScale: 2, opacity: 1, shadowBlur: 0 },
  { id: "dashed", label: "خط‌چین", fillMode: "outline", lineStyle: "dashed", strokeScale: 1.3, opacity: 1, shadowBlur: 0 },
  { id: "dotted", label: "نقطه‌چین", fillMode: "outline", lineStyle: "dotted", strokeScale: 1.5, opacity: 1, shadowBlur: 0 },
  { id: "glow", label: "درخشان", fillMode: "soft", lineStyle: "solid", strokeScale: 1.7, opacity: 1, shadowBlur: 12 },
  { id: "glass", label: "شیشه‌ای", fillMode: "soft", lineStyle: "solid", strokeScale: 0.8, opacity: 0.55, shadowBlur: 5 },
  { id: "pastel", label: "پاستلی", fillMode: "soft", lineStyle: "solid", strokeScale: 0.8, opacity: 0.62, shadowBlur: 0 },
  { id: "ink", label: "جوهر", fillMode: "solid", lineStyle: "solid", strokeScale: 1.5, opacity: 0.95, shadowBlur: 0 },
  { id: "minimal", label: "مینیمال", fillMode: "outline", lineStyle: "solid", strokeScale: 0.7, opacity: 0.85, shadowBlur: 0 },
  { id: "double-line", label: "خط برجسته", fillMode: "solid", lineStyle: "solid", strokeScale: 2.5, opacity: 1, shadowBlur: 0 },
  { id: "shadow", label: "سایه‌دار", fillMode: "solid", lineStyle: "solid", strokeScale: 1, opacity: 1, shadowBlur: 8 },
  { id: "vivid", label: "پررنگ", fillMode: "solid", lineStyle: "solid", strokeScale: 1.4, opacity: 1, shadowBlur: 2 },
  { id: "sketch", label: "خطی", fillMode: "outline", lineStyle: "dashed", strokeScale: 1, opacity: 0.8, shadowBlur: 0 },
  { id: "soft-outline", label: "حاشیه نرم", fillMode: "soft", lineStyle: "solid", strokeScale: 1.6, opacity: 0.7, shadowBlur: 2 },
  { id: "neon", label: "نئون", fillMode: "outline", lineStyle: "solid", strokeScale: 2, opacity: 1, shadowBlur: 16 },
  { id: "muted", label: "ملایم", fillMode: "soft", lineStyle: "solid", strokeScale: 0.7, opacity: 0.48, shadowBlur: 0 },
  { id: "heavy-outline", label: "دورخط برجسته", fillMode: "outline", lineStyle: "solid", strokeScale: 2.8, opacity: 1, shadowBlur: 0 },
  { id: "translucent", label: "نیمه‌شفاف", fillMode: "solid", lineStyle: "solid", strokeScale: 1, opacity: 0.38, shadowBlur: 0 }
];

const HUES = [
  { name: "قرمز", value: 0 },
  { name: "نارنجی", value: 28 },
  { name: "زرد", value: 52 },
  { name: "سبز", value: 112 },
  { name: "فیروزه‌ای", value: 174 },
  { name: "آبی", value: 212 },
  { name: "نیلی", value: 238 },
  { name: "بنفش", value: 270 },
  { name: "ارغوانی", value: 310 },
  { name: "صورتی", value: 336 }
];

function hslToHex(hue: number, saturation: number, lightness: number): string {
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const section = hue / 60;
  const secondary = chroma * (1 - Math.abs((section % 2) - 1));
  const [red, green, blue] =
    section < 1 ? [chroma, secondary, 0]
      : section < 2 ? [secondary, chroma, 0]
        : section < 3 ? [0, chroma, secondary]
          : section < 4 ? [0, secondary, chroma]
            : section < 5 ? [secondary, 0, chroma]
              : [chroma, 0, secondary];
  const offset = lightness - chroma / 2;
  return `#${[red, green, blue]
    .map((channel) => Math.round((channel + offset) * 255).toString(16).padStart(2, "0"))
    .join("")}`;
}

export const SHAPE_COLORS = HUES.flatMap((hue) =>
  Array.from({ length: 10 }, (_, index) => {
    const lightness = 0.28 + index * 0.065;
    return {
      id: hslToHex(hue.value, 0.82, lightness),
      label: `${hue.name} ${index + 1}`
    };
  })
);

function normalizedVertices(points: Point[]): Point[] {
  return points.map((point) => ({ x: point.x * 220, y: point.y * 180 }));
}

function regularPolygon(
  sides: number,
  initialAngle = -Math.PI / 2
): Point[] {
  return Array.from({ length: sides }, (_, index) => {
    const angle = initialAngle + (index * Math.PI * 2) / sides;
    return { x: 0.5 + Math.cos(angle) * 0.46, y: 0.5 + Math.sin(angle) * 0.46 };
  });
}

function radialPolygon(points: number, innerRadius: number): Point[] {
  return Array.from({ length: points * 2 }, (_, index) => {
    const angle = -Math.PI / 2 + (index * Math.PI) / points;
    const radius = index % 2 === 0 ? 0.46 : innerRadius;
    return { x: 0.5 + Math.cos(angle) * radius, y: 0.5 + Math.sin(angle) * radius };
  });
}

const CUSTOM_VERTICES: Partial<Record<ShapeKind, Point[]>> = {
  "arrow-right": [{ x: 0.04, y: 0.34 }, { x: 0.62, y: 0.34 }, { x: 0.62, y: 0.08 }, { x: 0.98, y: 0.5 }, { x: 0.62, y: 0.92 }, { x: 0.62, y: 0.66 }, { x: 0.04, y: 0.66 }],
  "arrow-left": [{ x: 0.96, y: 0.34 }, { x: 0.38, y: 0.34 }, { x: 0.38, y: 0.08 }, { x: 0.02, y: 0.5 }, { x: 0.38, y: 0.92 }, { x: 0.38, y: 0.66 }, { x: 0.96, y: 0.66 }],
  "arrow-up": [{ x: 0.34, y: 0.96 }, { x: 0.34, y: 0.38 }, { x: 0.08, y: 0.38 }, { x: 0.5, y: 0.02 }, { x: 0.92, y: 0.38 }, { x: 0.66, y: 0.38 }, { x: 0.66, y: 0.96 }],
  "arrow-down": [{ x: 0.34, y: 0.04 }, { x: 0.66, y: 0.04 }, { x: 0.66, y: 0.62 }, { x: 0.92, y: 0.62 }, { x: 0.5, y: 0.98 }, { x: 0.08, y: 0.62 }, { x: 0.34, y: 0.62 }],
  "double-arrow-horizontal": [{ x: 0.02, y: 0.5 }, { x: 0.28, y: 0.12 }, { x: 0.28, y: 0.34 }, { x: 0.72, y: 0.34 }, { x: 0.72, y: 0.12 }, { x: 0.98, y: 0.5 }, { x: 0.72, y: 0.88 }, { x: 0.72, y: 0.66 }, { x: 0.28, y: 0.66 }, { x: 0.28, y: 0.88 }],
  "double-arrow-vertical": [{ x: 0.5, y: 0.02 }, { x: 0.88, y: 0.28 }, { x: 0.66, y: 0.28 }, { x: 0.66, y: 0.72 }, { x: 0.88, y: 0.72 }, { x: 0.5, y: 0.98 }, { x: 0.12, y: 0.72 }, { x: 0.34, y: 0.72 }, { x: 0.34, y: 0.28 }, { x: 0.12, y: 0.28 }],
  chevron: [{ x: 0.08, y: 0.04 }, { x: 0.62, y: 0.04 }, { x: 0.96, y: 0.5 }, { x: 0.62, y: 0.96 }, { x: 0.08, y: 0.96 }, { x: 0.42, y: 0.5 }],
  cross: [{ x: 0.35, y: 0.02 }, { x: 0.65, y: 0.02 }, { x: 0.65, y: 0.35 }, { x: 0.98, y: 0.35 }, { x: 0.98, y: 0.65 }, { x: 0.65, y: 0.65 }, { x: 0.65, y: 0.98 }, { x: 0.35, y: 0.98 }, { x: 0.35, y: 0.65 }, { x: 0.02, y: 0.65 }, { x: 0.02, y: 0.35 }, { x: 0.35, y: 0.35 }],
  plus: [{ x: 0.4, y: 0.04 }, { x: 0.6, y: 0.04 }, { x: 0.6, y: 0.4 }, { x: 0.96, y: 0.4 }, { x: 0.96, y: 0.6 }, { x: 0.6, y: 0.6 }, { x: 0.6, y: 0.96 }, { x: 0.4, y: 0.96 }, { x: 0.4, y: 0.6 }, { x: 0.04, y: 0.6 }, { x: 0.04, y: 0.4 }, { x: 0.4, y: 0.4 }],
  tag: [{ x: 0.04, y: 0.18 }, { x: 0.65, y: 0.18 }, { x: 0.96, y: 0.5 }, { x: 0.65, y: 0.82 }, { x: 0.04, y: 0.82 }],
  "pentagon-arrow": [{ x: 0.04, y: 0.2 }, { x: 0.68, y: 0.2 }, { x: 0.98, y: 0.5 }, { x: 0.68, y: 0.8 }, { x: 0.04, y: 0.8 }],
  "hexagon-arrow": [{ x: 0.04, y: 0.25 }, { x: 0.58, y: 0.25 }, { x: 0.58, y: 0.04 }, { x: 0.98, y: 0.5 }, { x: 0.58, y: 0.96 }, { x: 0.58, y: 0.75 }, { x: 0.04, y: 0.75 }]
};

const LEGACY_POLYGONS: Partial<Record<ShapeKind, Point[]>> = {
  triangle: [{ x: 0.5, y: 0.03 }, { x: 0.97, y: 0.94 }, { x: 0.03, y: 0.94 }],
  "triangle-equilateral": regularPolygon(3),
  "triangle-isosceles": [{ x: 0.5, y: 0.03 }, { x: 0.9, y: 0.95 }, { x: 0.1, y: 0.95 }],
  "triangle-right": [{ x: 0.08, y: 0.08 }, { x: 0.08, y: 0.92 }, { x: 0.92, y: 0.92 }],
  "triangle-scalene": [{ x: 0.36, y: 0.04 }, { x: 0.96, y: 0.92 }, { x: 0.04, y: 0.74 }],
  rhombus: [{ x: 0.5, y: 0.03 }, { x: 0.97, y: 0.5 }, { x: 0.5, y: 0.97 }, { x: 0.03, y: 0.5 }],
  parallelogram: [{ x: 0.24, y: 0.08 }, { x: 0.96, y: 0.08 }, { x: 0.76, y: 0.92 }, { x: 0.04, y: 0.92 }],
  trapezoid: [{ x: 0.25, y: 0.08 }, { x: 0.75, y: 0.08 }, { x: 0.96, y: 0.92 }, { x: 0.04, y: 0.92 }],
  kite: [{ x: 0.5, y: 0.03 }, { x: 0.92, y: 0.42 }, { x: 0.5, y: 0.97 }, { x: 0.08, y: 0.42 }],
  quadrilateral: [{ x: 0.2, y: 0.12 }, { x: 0.9, y: 0.28 }, { x: 0.72, y: 0.9 }, { x: 0.08, y: 0.7 }],
  pentagon: regularPolygon(5),
  hexagon: regularPolygon(6),
  heptagon: regularPolygon(7),
  octagon: regularPolygon(8),
  star: radialPolygon(5, 0.2)
};

export function getShapeVertices(
  shapeKind: ShapeKind,
  width = 220,
  height = 180
): Point[] | undefined {
  const custom = CUSTOM_VERTICES[shapeKind];
  if (custom) return custom.map((point) => ({ x: point.x * width, y: point.y * height }));

  const legacy = LEGACY_POLYGONS[shapeKind];
  if (legacy) return legacy.map((point) => ({ x: point.x * width, y: point.y * height }));

  const polygonMatch = /^polygon-(\d+)$/.exec(shapeKind);
  if (polygonMatch) return normalizedVertices(
    regularPolygon(Number(polygonMatch[1]), 0)
  )
    .map((point) => ({ x: (point.x / 220) * width, y: (point.y / 180) * height }));

  const starMatch = /^star-(\d+)$/.exec(shapeKind);
  if (starMatch) {
    return radialPolygon(Number(starMatch[1]), 0.24)
      .map((point) => ({ x: point.x * width, y: point.y * height }));
  }

  const burstMatch = /^burst-(\d+)$/.exec(shapeKind);
  if (burstMatch) {
    return radialPolygon(Number(burstMatch[1]), 0.34)
      .map((point) => ({ x: point.x * width, y: point.y * height }));
  }

  const gearMatch = /^gear-(\d+)$/.exec(shapeKind);
  if (gearMatch) {
    const teeth = Number(gearMatch[1]);
    return Array.from({ length: teeth * 4 }, (_, index) => {
      const angle = -Math.PI / 2 + (index * Math.PI * 2) / (teeth * 4);
      const radius = index % 4 === 1 || index % 4 === 2 ? 0.46 : 0.34;
      return {
        x: width / 2 + Math.cos(angle) * width * radius,
        y: height / 2 + Math.sin(angle) * height * radius
      };
    });
  }

  return undefined;
}
