import { describe, expect, it } from "vitest";

import {
  createTextCardElement
} from "./textCardUtils";

describe("textCardUtils", () => {
  it("creates a blank rich-text card with the requested style", () => {
    const textCard = createTextCardElement(
      "quote",
      "transparent",
      7
    );

    expect(textCard).toMatchObject({
      type: "text-card",
      content: "<p></p>",
      templateId: "quote",
      colorId: "transparent",
      size: { width: 420, height: 240 },
      rotation: 0,
      zIndex: 7
    });
    expect(textCard.textColor).toMatch(/^#[\da-f]{6}$/i);
    expect(textCard.id).not.toBe("");
  });
});
