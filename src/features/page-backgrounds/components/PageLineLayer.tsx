
import type {
  CSSProperties
} from "react";

import type {
  PageLineStyleConfig
} from "../../documents/models/pageLine.types";

import styles from "./PageLineLayer.module.css";

interface PageLineLayerProps {
  config?: PageLineStyleConfig;
  marginRight?: number;
}

function toRgba(
  color: string,
  opacity: number
): string {
  const normalized = color.replace("#", "");

  const hex = normalized.length === 3
    ? normalized.split("").map((part) => part + part).join("")
    : normalized;

  if (!/^[0-9a-fA-F]{6}$/.test(hex)) {
    return `rgba(184, 178, 214, ${opacity})`;
  }

  const red = parseInt(hex.slice(0, 2), 16);
  const green = parseInt(hex.slice(2, 4), 16);
  const blue = parseInt(hex.slice(4, 6), 16);

  return `rgba(${red}, ${green}, ${blue}, ${opacity})`;
}

export function PageLineLayer({
  config,
  marginRight = 55
}: PageLineLayerProps) {
  if (!config || config.kind === "none") {
    return null;
  }

  const lineColor = toRgba(
    config.color,
    Math.min(1, Math.max(0, config.opacity))
  );

  const kindClass =
    config.kind === "solid"
      ? styles.solid
      : config.kind === "ruled"
        ? styles.ruled
        : styles.decorative;

  const patternClass =
    config.decorativePattern === "dotted"
      ? styles.dotted
      : config.decorativePattern === "dashed"
        ? styles.dashed
        : styles.double;

  const lineStyle = {
    "--line-color": lineColor,
    "--line-spacing": `${config.spacing}px`,
    "--line-thickness": `${config.thickness}px`
  } as CSSProperties;

  return (
    <div
      className={`${styles.layer} ${kindClass} ${
        config.kind === "decorative"
          ? patternClass
          : ""
      }`}
      style={lineStyle}
      aria-hidden="true"
    >
      {config.kind === "ruled" &&
        config.showMargin && (
          <span
            className={styles.margin}
            style={{ right: `${marginRight}px` }}
          />
        )}
    </div>
  );
}
