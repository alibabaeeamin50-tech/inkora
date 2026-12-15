import type {
  CSSProperties
} from "react";

import type {
  DocumentElement,
  IconElement
} from "../../documents/models/element.types";

import { IconGlyph } from "./IconGlyph";

import styles from "./DocumentIconLayer.module.css";

interface DocumentIconLayerProps {
  elements: DocumentElement[];
  pageWidth: number;
  pageHeight: number;
}

export function DocumentIconLayer({
  elements,
  pageWidth,
  pageHeight
}: DocumentIconLayerProps) {
  const icons = elements
    .filter(
      (element): element is IconElement =>
        element.type === "icon" &&
        !element.hidden
    )
    .sort((a, b) => a.zIndex - b.zIndex);

  return (
    <div
      className={styles.layer}
      aria-hidden="true"
    >
      {icons.map((element) => {
        const iconStyle: CSSProperties = {
          left: `${(element.position.x / pageWidth) * 100}%`,
          top: `${(element.position.y / pageHeight) * 100}%`,
          width: `${(element.size.width / pageWidth) * 100}%`,
          height: `${(element.size.height / pageHeight) * 100}%`,
          transform: `rotate(${element.rotation}deg)`
        };

        return (
          <div
            key={element.id}
            className={styles.icon}
            style={iconStyle}
          >
            <IconGlyph
              name={element.iconName}
              color={element.color}
              animation={element.animation}
              size="100%"
            />
          </div>
        );
      })}
    </div>
  );
}