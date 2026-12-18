const encoder = new TextEncoder();
const DIGITS = "0123456789";
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

function randomIndex(length: number): number {
  const maximum = Math.floor(256 / length) * length;
  const random = new Uint8Array(16);
  while (true) {
    crypto.getRandomValues(random);
    for (const byte of random) {
      if (byte < maximum) return byte % length;
    }
  }
}

export function randomId(): string {
  return crypto.randomUUID();
}

export function randomCommunityCode(): string {
  const characters = [
    ...Array.from({ length: 6 }, () => DIGITS[randomIndex(DIGITS.length)]),
    ...Array.from({ length: 4 }, () => LETTERS[randomIndex(LETTERS.length)])
  ];
  for (let index = characters.length - 1; index > 0; index -= 1) {
    const swapIndex = randomIndex(index + 1);
    [characters[index], characters[swapIndex]] = [
      characters[swapIndex],
      characters[index]
    ];
  }
  return characters.join("");
}

export function isValidCommunityCode(value: string): boolean {
  return /^[A-Z0-9]{10}$/.test(value) && (value.match(/[A-Z]/g) ?? []).length === 4;
}

export async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}
