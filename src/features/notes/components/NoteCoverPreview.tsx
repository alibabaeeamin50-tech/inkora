import type {
  CSSProperties
} from "react";

import {
  noteTemplates
} from "../data/noteTemplates";

import {
  noteIconOptions
} from "../data/noteIcons";

import type {
  NoteAppearance
} from "../models/noteAppearance.types";

import {
  DEFAULT_NOTE_APPEARANCE
} from "../models/noteAppearance.types";

import styles from "./NoteCoverPreview.module.css";

interface NoteCoverPreviewProps {
  appearance?: NoteAppearance;
  compact?: boolean;
}

export function NoteCoverPreview({
  appearance = DEFAULT_NOTE_APPEARANCE,
  compact = false
}: NoteCoverPreviewProps) {
  const template =
    noteTemplates.find(
      (item) => item.id === appearance.templateId
    ) ?? noteTemplates[0];

  const iconOption =
    noteIconOptions.find(
      (item) => item.id === appearance.icon
    ) ?? noteIconOptions[0];

  const Icon = iconOption.Icon;

  const style = {
    "--cover-background": template.coverBackground,
    "--cover-foreground": template.coverForeground,
    "--cover-accent": appearance.accentColor
  } as CSSProperties;

  return (
    <div
      className={`${styles.cover} ${
        compact ? styles.compact : ""
      }`}
      style={style}
      data-pattern={template.pattern}
      data-template={template.id}
      aria-label={`قالب ${template.name}`}
    >
      <div className={styles.iconFrame}>
        <Icon
          size={compact ? 20 : 35}
          strokeWidth={1.7}
        />
      </div>

      <div className={styles.decorLines}>
        <span />
        <span />
        <span />
      </div>

      {!compact && (
        <span className={styles.templateName}>
          {template.name}
        </span>
      )}
    </div>
  );
}