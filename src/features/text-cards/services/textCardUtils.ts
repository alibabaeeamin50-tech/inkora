import { nanoid } from "nanoid";

import type {
  TextCardColorId,
  TextCardElement,
  TextCardTemplateId
} from "../../documents/models/element.types";

import {
  getTextCardTheme
} from "../constants/textCardStyles";

export function createTextCardElement(
  templateId: TextCardTemplateId,
  colorId: TextCardColorId,
  zIndex = 1
): TextCardElement {
  const theme = getTextCardTheme(colorId);

  return {
    id: nanoid(),
    type: "text-card",
    content: "<p></p>",
    templateId,
    colorId,
    textColor: theme.foreground,
    position: { x: 187, y: 180 },
    size: { width: 420, height: 240 },
    rotation: 0,
    zIndex
  };
}
