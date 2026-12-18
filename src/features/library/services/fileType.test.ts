// @vitest-environment jsdom

import { describe, expect, it } from "vitest";

import { detectImportedFile } from "./fileType";

describe("detectImportedFile", () => {
  it("recognizes PPTX files by extension even when the browser omits the MIME type", () => {
    const file = new File(["presentation"], "slides.PPTX");

    expect(detectImportedFile(file)).toEqual({
      kind: "pptx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.presentationml.presentation"
    });
  });

  it("recognizes PPTX files by MIME type", () => {
    const file = new File(
      ["presentation"],
      "slides",
      {
        type:
          "application/vnd.openxmlformats-officedocument.presentationml.presentation"
      }
    );

    expect(detectImportedFile(file)?.kind).toBe("pptx");
  });
});
