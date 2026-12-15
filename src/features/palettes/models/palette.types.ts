export interface ColorPalette {
  id: string;

  name: string;

  colors: string[];

  category:
    | "brand"
    | "pastel"
    | "vivid"
    | "neutral"
    | "custom";
}
