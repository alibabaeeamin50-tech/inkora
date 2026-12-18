const DIGITS = "0123456789";
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

function randomIndex(cryptoApi: Crypto, length: number): number {
  const maximum = Math.floor(256 / length) * length;
  const random = new Uint8Array(16);
  while (true) {
    cryptoApi.getRandomValues(random);
    for (const byte of random) {
      if (byte < maximum) return byte % length;
    }
  }
}

function randomCharacter(cryptoApi: Crypto, alphabet: string): string {
  return alphabet[randomIndex(cryptoApi, alphabet.length)];
}

function isValidCommunityCode(value: string): boolean {
  const code = normalizeCommunityCode(value);
  return /^[A-Z0-9]{10}$/.test(code) && (code.match(/[A-Z]/g) ?? []).length === 4;
}

export function normalizeCommunityCode(value: string): string {
  return value
    .replace(/[۰-۹]/g, (digit) =>
      String(digit.charCodeAt(0) - "۰".charCodeAt(0))
    )
    .replace(/[٠-٩]/g, (digit) =>
      String(digit.charCodeAt(0) - "٠".charCodeAt(0))
    )
    .replace(/[\s-]+/g, "")
    .toUpperCase();
}

export function sanitizeCommunityCodeInput(value: string): string {
  return normalizeCommunityCode(value).replace(/[^A-Z0-9]/g, "").slice(0, 10);
}

export function createCommunityCode(): {
  display: string;
  canonical: string;
} {
  const cryptoApi = globalThis.crypto;
  if (!cryptoApi?.getRandomValues) {
    throw new Error("تولید کد امن در این مرورگر پشتیبانی نمی‌شود.");
  }

  const characters = [
    ...Array.from({ length: 6 }, () => randomCharacter(cryptoApi, DIGITS)),
    ...Array.from({ length: 4 }, () => randomCharacter(cryptoApi, LETTERS))
  ];
  for (let index = characters.length - 1; index > 0; index -= 1) {
    const swapIndex = randomIndex(cryptoApi, index + 1);
    [characters[index], characters[swapIndex]] = [
      characters[swapIndex],
      characters[index]
    ];
  }
  const code = characters.join("");

  return {
    display: code,
    canonical: code
  };
}

export { isValidCommunityCode };
