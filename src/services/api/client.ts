import {
  getSupabaseAccessToken,
  isSupabaseConfigured
} from "../../lib/supabase/client";

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, "");

export function isApiConfigured(): boolean {
  return Boolean(API_BASE);
}

export class ApiError extends Error {
  public status: number;
  public code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
    this.name = "ApiError";
  }
}

async function createHeaders(init: RequestInit = {}): Promise<Headers> {
  const headers = new Headers(init.headers);
  if (isSupabaseConfigured()) {
    try {
      const accessToken = await getSupabaseAccessToken();
      if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
    } catch {
      throw new ApiError(503, "AUTH_SESSION_UNAVAILABLE", "خواندن نشست احراز هویت ناموفق بود.");
    }
  }
  if (
    init.body &&
    !headers.has("Content-Type") &&
    !(typeof FormData !== "undefined" && init.body instanceof FormData)
  ) {
    headers.set("Content-Type", "application/json");
  }
  return headers;
}

function apiUrl(path: string): string {
  if (!API_BASE) throw new Error("VITE_API_BASE_URL is not configured");
  return `${API_BASE}${path.startsWith("/") ? path : `/${path}`}`;
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(apiUrl(path), {
    ...init,
    headers: await createHeaders(init),
    credentials: "omit"
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = result?.error ?? {};
    throw new ApiError(
      response.status,
      error.code ?? "REQUEST_FAILED",
      error.message ?? `Request failed (${response.status})`
    );
  }
  return result as T;
}

export async function apiRequestBlob(path: string): Promise<{ blob: Blob; filename: string }> {
  const response = await fetch(apiUrl(path), {
    headers: await createHeaders(),
    credentials: "omit"
  });
  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    const error = result?.error ?? {};
    throw new ApiError(
      response.status,
      error.code ?? "DOWNLOAD_FAILED",
      error.message ?? `Request failed (${response.status})`
    );
  }
  const disposition = response.headers.get("Content-Disposition") ?? "";
  const utfMatch = disposition.match(/filename\*=UTF-8''([^;]+)/i);
  const plainMatch = disposition.match(/filename="?([^";]+)"?/i);
  const encodedName = utfMatch?.[1] ?? plainMatch?.[1] ?? "download";
  let filename = encodedName;
  try {
    filename = decodeURIComponent(encodedName);
  } catch {
    filename = encodedName;
  }
  return { blob: await response.blob(), filename };
}
