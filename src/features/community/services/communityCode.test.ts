import { describe, expect, it } from "vitest";

import {
  createCommunityCode,
  isValidCommunityCode,
  normalizeCommunityCode,
  sanitizeCommunityCodeInput
} from "./communityCode";

describe("community codes", () => {
  it("creates ten characters with six digits and four English letters", () => {
    const code = createCommunityCode();
    const digits = code.display.match(/[0-9]/g) ?? [];
    const letters = code.display.match(/[A-Z]/g) ?? [];

    expect(code.canonical).toMatch(/^[A-Z0-9]{10}$/);
    expect(digits).toHaveLength(6);
    expect(letters).toHaveLength(4);
    expect(isValidCommunityCode(code.canonical)).toBe(true);
    expect(normalizeCommunityCode(code.display)).toBe(code.canonical);
  });

  it("normalizes Persian and Arabic-Indic digits", () => {
    expect(normalizeCommunityCode("۱۲AB۳ ٤c٥٦")).toBe("12AB34C56");
  });

  it("accepts mixed-script profile codes in the contact input", () => {
    expect(sanitizeCommunityCodeInput("۵40ab۸۸9CD")).toBe("540AB889CD");
    expect(sanitizeCommunityCodeInput("12-ab-34-cd-56")).toBe("12AB34CD56");
    expect(isValidCommunityCode("12AB34CD56")).toBe(true);
    expect(isValidCommunityCode("1234567890")).toBe(false);
  });
});
