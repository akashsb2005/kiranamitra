import { adminJson, requirePlatformAdmin } from "@/lib/auth/admin-guard";
import {
  ADMIN_DEVICE_COOKIE,
  hashToken,
  readCookieFromHeader,
  safeEqualHex,
} from "@/lib/auth/admin-device";

export async function GET(request: Request) {
  const auth = await requirePlatformAdmin(request);
  if ("error" in auth) return auth.error;

  const admin = auth.admin;
  const [reqRes, devRes] = await Promise.all([
    admin
      .from("admin_login_requests")
      .select(
        "id, email, ip, device_label, status, trust_device, created_at, expires_at, resolved_at"
      )
      .order("created_at", { ascending: false })
      .limit(40),
    admin
      .from("admin_trusted_devices")
      .select("id, label, ip, device_hash, created_at, last_used_at")
      .eq("user_id", auth.user.id)
      .order("last_used_at", { ascending: false }),
  ]);

  if (reqRes.error || devRes.error) {
    return adminJson({
      ok: true,
      tableReady: false,
      requests: [],
      devices: [],
    });
  }

  const cookieToken = readCookieFromHeader(
    request.headers.get("cookie"),
    ADMIN_DEVICE_COOKIE
  );
  const currentHash = cookieToken ? hashToken(cookieToken) : null;

  const devices = (devRes.data ?? []).map((d) => ({
    id: d.id,
    label: d.label,
    ip: d.ip,
    created_at: d.created_at,
    last_used_at: d.last_used_at,
    is_current: Boolean(currentHash && safeEqualHex(currentHash, d.device_hash)),
  }));

  const now = Date.now();
  const requests = (reqRes.data ?? []).map((r) => ({
    ...r,
    status:
      r.status === "pending" && new Date(r.expires_at).getTime() <= now
        ? "expired"
        : r.status,
  }));

  return adminJson({
    ok: true,
    tableReady: true,
    requests,
    devices,
  });
}
