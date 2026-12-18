import { generateKeyPairSync, sign } from "node:crypto";
import { vi } from "vitest";

export const SUPABASE_URL = "https://inkora-test.supabase.co";
export const TEST_PUBLISHABLE_KEY = "sb_publishable_test_key";
export const DEFAULT_USER_ID = "6a000000-0000-4000-8000-000000000001";

const keyId = "inkora-test-key";
const { privateKey, publicKey } = generateKeyPairSync("ec", {
  namedCurve: "prime256v1"
});
const publicJwk = {
  ...publicKey.export({ format: "jwk" }),
  kid: keyId,
  alg: "ES256",
  use: "sig"
};

function base64Url(value: string | Buffer): string {
  return Buffer.from(value).toString("base64url");
}

export function createSupabaseToken(
  claimOverrides: Record<string, unknown> = {},
  signingKey = privateKey
): string {
  const header = base64Url(JSON.stringify({ alg: "ES256", typ: "JWT", kid: keyId }));
  const claims = base64Url(JSON.stringify({
    iss: `${SUPABASE_URL}/auth/v1`,
    aud: "authenticated",
    exp: Math.floor(Date.now() / 1000) + 3600,
    iat: Math.floor(Date.now() / 1000),
    sub: DEFAULT_USER_ID,
    email: "student@example.test",
    user_metadata: { full_name: "Test Student", role: "admin" },
    ...claimOverrides
  }));
  const message = `${header}.${claims}`;
  const signature = sign("sha256", Buffer.from(message), {
    key: signingKey,
    dsaEncoding: "ieee-p1363"
  });
  return `${message}.${signature.toString("base64url")}`;
}

export function installJwksFetchMock(): void {
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
    const url = input instanceof Request
      ? input.url
      : input instanceof URL
        ? input.href
        : input;
    if (url !== `${SUPABASE_URL}/auth/v1/.well-known/jwks.json`) {
      throw new TypeError("Unexpected network request in auth test.");
    }
    return new Response(JSON.stringify({ keys: [publicJwk] }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  }));
}
