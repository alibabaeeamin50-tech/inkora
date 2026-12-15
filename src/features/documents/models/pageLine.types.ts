
export type PageLineKind =
  | "none"
  | "solid"
  | "ruled"
  | "decorative";

export type DecorativeLinePattern =
  | "double"
  | "dotted"
  | "dashed";

export type PageLineApplyScope =
  | "current"
  | "all";

export interface PageLineStyleConfig {
  kind: PageLineKind;
  color: string;
  opacity: number;
  spacing: number;
  thickness: number;
  showMargin: boolean;
  decorativePattern: DecorativeLinePattern;
}

export const DEFAULT_PAGE_LINE_STYLE: PageLineStyleConfig = {
  kind: "none",
  color: "#B8B2D6",
  opacity: 0.65,
  spacing: 32,
  thickness: 1,
  showMargin: true,
  decorativePattern: "double"
};

export const PAGE_LINE_COLORS = [
  "#B8B2D6",
  "#8FA8D8",
  "#75BDAA",
  "#E5A0A8",
  "#D9B66F",
  "#777777",
  "#45405B",
  "#B9C9C1"
];
