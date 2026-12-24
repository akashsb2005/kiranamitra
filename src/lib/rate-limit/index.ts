import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export interface RateLimitResult {
  allowed: boolean;
}

/**
 * Rate limiter supporting Upstash Redis REST when configured,
 * otherwise falling back cleanly to the atomic Postgres `check_rate_limit` RPC.
 */
export async function checkRateLimit(
  key: string,
  maxRequests: number,
  windowSeconds: number
): Promise<RateLimitResult> {
  const upstashUrl = process.env.UPSTASH_REDIS_REST_URL;
  const upstashToken = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (upstashUrl && upstashToken) {
    try {
      const pipelineRes = await fetch(`${upstashUrl}/pipeline`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${upstashToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify([
          ["INCR", key],
          ["EXPIRE", key, windowSeconds, "NX"],
        ]),
        cache: "no-store",
      });
      if (pipelineRes.ok) {
        const data = (await pipelineRes.json()) as Array<{ result?: number }>;
        const count = Number(data?.[0]?.result ?? 1);
        return { allowed: count <= maxRequests };
      }
    } catch {
      // Fall through to Postgres limiter
    }
  }

  try {
    const admin = createAdminSupabaseClient();
    const { data, error } = await admin.rpc("check_rate_limit", {
      p_key: key,
      p_max: maxRequests,
      p_window_secs: windowSeconds,
    });
    if (error) return { allowed: true };
    return { allowed: Boolean(data) };
  } catch {
    return { allowed: true };
  }
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

