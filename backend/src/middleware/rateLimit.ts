import type { Context, MiddlewareHandler } from "hono";
import type { AppEnv } from "../types";
import { randomId, sha256 } from "../shared/crypto";

/** Durable D1-backed fixed-window limiter. The bucket stores only a digest of the client address. */
type RateLimitFailureHandler = (error: unknown, context: Context<AppEnv>) => void;

export function rateLimit(
  scope: string,
  max: number,
  windowSeconds: number,
  onFailure?: RateLimitFailureHandler
): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const address = c.req.header("CF-Connecting-IP")
      ?? c.req.header("x-forwarded-for")?.split(",")[0]?.trim()
      ?? "unknown";
    const now = Math.floor(Date.now() / 1000);
    const cutoff = now - windowSeconds;
    let row: { n: number; first: number | null } | null;

    try {
      const bucket = `${scope}:${await sha256(address)}`;
      await c.env.DB.prepare("DELETE FROM rate_limit_attempts WHERE created_at<?")
        .bind(cutoff - 86400)
        .run();
      await c.env.DB.prepare("INSERT INTO rate_limit_attempts(id,bucket,created_at) VALUES(?,?,?)")
        .bind(randomId(), bucket, now)
        .run();
      row = await c.env.DB.prepare(
        "SELECT COUNT(*) n,MIN(created_at) first FROM rate_limit_attempts WHERE bucket=? AND created_at>=?"
      )
        .bind(bucket, cutoff)
        .first<{ n: number; first: number | null }>();
    } catch (error) {
      onFailure?.(error, c);
      throw error;
    }

    if ((row?.n ?? 0) > max) {
      const retry = Math.max(1, (row?.first ?? now) + windowSeconds - now);
      c.header("Retry-After", String(retry));
      return c.json({ error: { code: "RATE_LIMITED", message: "تعداد درخواست‌ها بیش از حد مجاز است." } }, 429);
    }

    await next();
  };
}
