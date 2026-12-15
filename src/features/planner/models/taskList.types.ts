export type TaskListDesignId =
  | "minimal"
  | "outline"
  | "soft"
  | "solid"
  | "glass"
  | "elevated"
  | "dashed"
  | "double"
  | "top-accent"
  | "side-accent"
  | "striped"
  | "gradient"
  | "pill"
  | "compact"
  | "card"
  | "neon"
  | "inset"
  | "underline"
  | "ticket"
  | "paper";

export type TaskListColorFamily =
  | "rose"
  | "coral"
  | "orange"
  | "amber"
  | "lime"
  | "mint"
  | "teal"
  | "sky"
  | "blue"
  | "violet";

export type TaskListColorShade =
  | "mist"
  | "light"
  | "soft"
  | "bright"
  | "deep";

export type TaskListColorId =
  `${TaskListColorFamily}-${TaskListColorShade}`;
