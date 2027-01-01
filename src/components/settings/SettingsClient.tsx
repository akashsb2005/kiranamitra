"use client";

import React, { useState } from "react";
import Link from "next/link";
import { BellRing, CheckCircle2, Copy, CreditCard, Eye, EyeOff, KeyRound, QrCode, RefreshCw } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useI18n } from "@/lib/i18n/provider";
import { LOCALES } from "@/lib/i18n";
import { BUSINESS_GROUPS, BUSINESS_TYPES, getBusinessType } from "@/lib/business-types";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { StaffSection } from "@/components/settings/StaffSection";
import { ThemePickerSection } from "@/components/settings/ThemePickerSection";
import { PlatformUpiRenewCard } from "@/components/settings/PlatformUpiRenewCard";
import type { Locale, Shop, ShopRole } from "@/types/database";

interface SettingsClientProps {
  shop: Shop;
  role: ShopRole;
  isWritable: boolean;
  trialDaysLeft: number;
  trialMinutesLeft?: number;
  platformUpiId?: string;
  platformUpiName?: string;
  platformWhatsapp?: string;
  platformQrUrl?: string | null;
  subscriptionPriceInr?: number;
  razorpayEnabled?: boolean;
}

export function SettingsClient({
  shop,
  role,
  isWritable,
  trialDaysLeft,
  trialMinutesLeft,
  platformUpiId = "",
  platformUpiName = "KiranaMitra",
  platformWhatsapp = "",
  platformQrUrl = null,
  subscriptionPriceInr = 199,
  razorpayEnabled = false,
}: SettingsClientProps) {
  const { locale, setLocale, t } = useI18n();
  const isOwner = role === "owner";

  const [name, setName] = useState(shop.name);
  const [nameLocal, setNameLocal] = useState(shop.name_local ?? "");
  const [phone, setPhone] = useState(shop.phone);
  const [address, setAddress] = useState(shop.address ?? "");
  const [upiId, setUpiId] = useState(shop.upi_id ?? "");
  const [upiPayeeName, setUpiPayeeName] = useState(shop.upi_payee_name ?? shop.name);
  const [acceptPublicOrders, setAcceptPublicOrders] = useState(shop.accept_public_orders);
  const [allowDelivery, setAllowDelivery] = useState(shop.allow_delivery);
  const [gstInclusive, setGstInclusive] = useState(shop.gst_inclusive ?? true);
  const [businessType, setBusinessType] = useState(shop.business_type ?? "grocery");
  const [businessTypeLabel, setBusinessTypeLabel] = useState(shop.business_type_label ?? "");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [subscribing, setSubscribing] = useState(false);
  const [showEarlyRenew, setShowEarlyRenew] = useState(false);
  const [notifStatus, setNotifStatus] = useState<"unknown" | "granted" | "default" | "denied">("unknown");
  const [notifMsg, setNotifMsg] = useState<string | null>(null);
  const [pushDiag, setPushDiag] = useState<{
    vapidConfigured: boolean;
    fcmConfigured: boolean;
    fcmError?: string | null;
    webSubscriptions: number;
    nativeTokens: number;
    tablesReady: { push_subscriptions: boolean; native_push_tokens: boolean };
  } | null>(null);
  const [sendingTestPush, setSendingTestPush] = useState(false);

  const refreshPushDiag = React.useCallback(async () => {
    try {
      const r = await fetch(`/api/push/test?shop_id=${shop.id}`);
      if (!r.ok) return;
      const d = await r.json();
      if (d?.ok) setPushDiag(d);
    } catch {
      // Ignore
    }
  }, [shop.id]);

  React.useEffect(() => {
    refreshPushDiag();
  }, [refreshPushDiag]);

  async function handleSendServerTestPush() {
    setNotifMsg(null);
    setSendingTestPush(true);
    try {
      const res = await fetch("/api/push/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shop_id: shop.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Test push failed");
      const r = data.report as {
        vapidConfigured: boolean;
        fcmConfigured: boolean;
        webSubscriptions: number;
        webSent: number;
        fcmTokens: number;
        fcmSent: number;
        lastError: string | null;
      };
      if (r.webSent > 0 || r.fcmSent > 0) {
        setNotifMsg(
          `Test push SENT! Web Push: ${r.webSent}/${r.webSubscriptions} · Android FCM: ${r.fcmSent}/${r.fcmTokens}. Lock your screen to verify!`
        );
      } else if (!r.vapidConfigured && !r.fcmConfigured) {
        setNotifMsg(
          "Server push keys missing in Vercel: add VAPID keys (for Chrome/PWA) or FIREBASE_SERVICE_ACCOUNT_JSON (for Android APK), then redeploy."
        );
      } else if (r.webSubscriptions === 0 && r.fcmTokens === 0) {
        setNotifMsg(
          "No phone is registered for closed-app push yet. Allow Notifications above (or install the new APK with Firebase configured)."
        );
      } else {
        setNotifMsg(`Push could not deliver: ${r.lastError || "Check keys & device settings."}`);
      }
      // Refresh diagnostic counts
      const fresh = await fetch(`/api/push/test?shop_id=${shop.id}`).then((x) => x.json()).catch(() => null);
      if (fresh?.ok) setPushDiag(fresh);
    } catch (err) {
      setNotifMsg(err instanceof Error ? err.message : "Test push failed");
    } finally {
      setSendingTestPush(false);
    }
  }
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [pwCopied, setPwCopied] = useState(false);
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMsg, setPwMsg] = useState<string | null>(null);
  const [pwErr, setPwErr] = useState<string | null>(null);

  function generateOwnerPassword() {
    const words = ["Kirana", "Shop", "Mitra", "Vyapar", "Store"];
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
    const prefix = words[Math.floor(Math.random() * words.length)];
    const arr = new Uint32Array(6);
    crypto.getRandomValues(arr);
    let suffix = "";
    for (let i = 0; i < arr.length; i++) suffix += chars[arr[i] % chars.length];
    const generated = `${prefix}@${suffix}`;
    setNewPw(generated);
    setConfirmPw(generated);
    setShowPw(true);
    setPwCopied(false);
    setPwErr(null);
    setPwMsg(null);
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwErr(null);
    setPwMsg(null);
    if (newPw.length < 6) {
      setPwErr("Password must be at least 6 characters.");
      return;
    }
    if (newPw !== confirmPw) {
      setPwErr("Both passwords do not match.");
      return;
    }
    setPwSaving(true);
    try {
      const supabase = createClient();
      const { error: err } = await supabase.auth.updateUser({ password: newPw });
      if (err) throw err;
      setPwMsg("Password updated! Use this new password next time you sign in.");
      setNewPw("");
      setConfirmPw("");
    } catch (err) {
      setPwErr(err instanceof Error ? err.message : "Could not update password");
    } finally {
      setPwSaving(false);
    }
  }

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const cap = (
      window as unknown as {
        Capacitor?: {
          isNativePlatform?: () => boolean;
          Plugins?: {
            PushNotifications?: {
              checkPermissions: () => Promise<{ receive: string }>;
            };
          };
        };
      }
    ).Capacitor;

    if (cap?.isNativePlatform?.() && cap.Plugins?.PushNotifications) {
      cap.Plugins.PushNotifications.checkPermissions()
        .then((perm) => {
          if (perm.receive === "granted") setNotifStatus("granted");
          else if (perm.receive === "denied") setNotifStatus("denied");
          else setNotifStatus("default");
        })
        .catch(() => {
          if ("Notification" in window) setNotifStatus(Notification.permission);
        });
      return;
    }

    if ("Notification" in window) {
      setNotifStatus(Notification.permission);
    }
  }, []);

  async function handleEnableAndTestRing() {
    setNotifMsg(null);
    try {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtor) {
        const ctx = new AudioCtor();
        if (ctx.state === "suspended") await ctx.resume();
        const now = ctx.currentTime;
        [880, 1174.66, 1318.51].forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "triangle";
          osc.frequency.setValueAtTime(freq, now + i * 0.14);
          gain.gain.setValueAtTime(0.001, now + i * 0.14);
          gain.gain.exponentialRampToValueAtTime(0.32, now + i * 0.14 + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.14 + 0.13);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + i * 0.14);
          osc.stop(now + i * 0.14 + 0.15);
        });
      }
      navigator.vibrate?.([350, 120, 350]);
    } catch {
      // Ignore audio errors
    }

    // 1) Native Android / iOS APK (Capacitor FCM)
    const cap = (
      window as unknown as {
        Capacitor?: {
          isNativePlatform?: () => boolean;
          getPlatform?: () => string;
          Plugins?: {
            PushNotifications?: {
              checkPermissions: () => Promise<{ receive: string }>;
              requestPermissions: () => Promise<{ receive: string }>;
              register: () => Promise<void>;
              removeAllListeners?: () => Promise<void>;
              addListener: (
                event: string,
                cb: (data: { value?: string; error?: string }) => void
              ) => Promise<{ remove: () => void }>;
            };
          };
        };
      }
    ).Capacitor;

    if (cap?.isNativePlatform?.() && cap.Plugins?.PushNotifications) {
      try {
        const push = cap.Plugins.PushNotifications;
        let perm = await push.checkPermissions();
        if (perm.receive !== "granted") {
          perm = await push.requestPermissions();
        }
        if (perm.receive !== "granted") {
          setNotifStatus("denied");
          setNotifMsg(
            "Blocked in Android settings. Open Phone Settings → Apps → KiranaMitra → Notifications → Allow."
          );
          return;
        }
        setNotifStatus("granted");

        const result = await new Promise<{ ok: boolean; msg: string }>((resolve) => {
          let settled = false;
          let regHandle: { remove: () => void } | null = null;
          let errHandle: { remove: () => void } | null = null;
          const cleanup = () => {
            try {
              regHandle?.remove();
            } catch {
              // Ignore
            }
            try {
              errHandle?.remove();
            } catch {
              // Ignore
            }
          };
          const finish = (ok: boolean, msg: string) => {
            if (settled) return;
            settled = true;
            cleanup();
            resolve({ ok, msg });
          };
          const timer = setTimeout(() => {
            finish(
              false,
              "Permission allowed, but no FCM token arrived (check that FIREBASE_GOOGLE_SERVICES_JSON is set in GitHub Secrets and reinstall the APK)."
            );
          }, 8000);

          push
            .addListener("registration", async (token) => {
              clearTimeout(timer);
              if (!token.value) {
                finish(false, "Received empty FCM token from Android.");
                return;
              }
              try {
                const res = await fetch("/api/push/native", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    shop_id: shop.id,
                    token: token.value,
                    platform: cap.getPlatform?.() === "ios" ? "ios" : "android",
                  }),
                });
                const body = await res.json().catch(() => ({}));
                if (!res.ok) {
                  finish(false, `Could not save FCM token: ${body.error || `HTTP ${res.status}`}`);
                  return;
                }
                finish(true, "Android APK registered for closed-app FCM push! Tap 'Send Closed-App Test Push' to verify.");
              } catch (err) {
                finish(false, err instanceof Error ? err.message : "Failed to save FCM token.");
              }
            })
            .then((h) => {
              regHandle = h;
              if (settled) cleanup();
            })
            .catch(() => {});

          push
            .addListener("registrationError", (err) => {
              clearTimeout(timer);
              finish(
                false,
                `Android FCM error: ${err.error || "google-services.json missing in this APK build."}`
              );
            })
            .then((h) => {
              errHandle = h;
              if (settled) cleanup();
            })
            .catch(() => {});

          push.register().catch((err) => {
            clearTimeout(timer);
            finish(false, err instanceof Error ? err.message : "Native push register failed.");
          });
        });

        setNotifMsg(result.msg);
        await refreshPushDiag();
      } catch (err) {
        setNotifMsg(err instanceof Error ? err.message : "Could not register Android push.");
      }
      return;
    }

    // 2) Chrome / Edge / Installed PWA (Web Push VAPID)
    if (typeof window === "undefined" || !("Notification" in window)) {
      setNotifMsg("Ring chime tested! Use Chrome Android or the APK for system notifications.");
      return;
    }

    const perm =
      Notification.permission === "granted"
        ? "granted"
        : await Notification.requestPermission();
    setNotifStatus(perm);
    if (perm === "granted") {
      let webRegisteredMsg = "";
      const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
      if (vapidKey && "serviceWorker" in navigator && "PushManager" in window) {
        try {
          const reg = await navigator.serviceWorker.ready;
          let sub = await reg.pushManager.getSubscription();
          if (!sub) {
            const padding = "=".repeat((4 - (vapidKey.length % 4)) % 4);
            const base64 = (vapidKey + padding).replace(/-/g, "+").replace(/_/g, "/");
            const rawData = atob(base64);
            const buf = new ArrayBuffer(rawData.length);
            const appServerKey = new Uint8Array(buf);
            for (let i = 0; i < rawData.length; ++i) appServerKey[i] = rawData.charCodeAt(i);
            sub = await reg.pushManager.subscribe({
              userVisibleOnly: true,
              applicationServerKey: appServerKey,
            });
          }
          const json = sub.toJSON();
          const res = await fetch("/api/push/subscribe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              shop_id: shop.id,
              endpoint: sub.endpoint,
              p256dh: json.keys?.p256dh,
              auth: json.keys?.auth,
            }),
          });
          if (res.ok) {
            webRegisteredMsg = " Phone registered for closed-app Web Push!";
          } else {
            const body = await res.json().catch(() => ({}));
            webRegisteredMsg = ` (Could not save push subscription: ${body.error || res.status})`;
          }
        } catch (err) {
          webRegisteredMsg = ` (Web Push subscribe error: ${err instanceof Error ? err.message : "failed"})`;
        }
      }

      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.ready
          .then((reg) =>
            reg.showNotification("KiranaMitra Test Ring 🔔", {
              body: "Orders, payments & shop alerts will ring like this!",
              icon: "/icons/icon.svg",
              badge: "/icons/icon.svg",
              tag: "km-test-ring",
              renotify: true,
              vibrate: [350, 120, 350],
            } as NotificationOptions)
          )
          .catch(() => {});
      }
      setNotifMsg(`Allowed in device settings!${webRegisteredMsg}`);
      await refreshPushDiag();
    } else if (perm === "denied") {
      setNotifMsg("Blocked in device settings. Open Phone Settings → Notifications → Allow KiranaMitra.");
    }
  }

  async function handleSaveShop(e: React.FormEvent) {
    e.preventDefault();
    if (!isOwner) return;
    setError(null);
    setSaved(false);
    setSaving(true);
    try {
      const supabase = createClient();
      const { error: updateErr } = await supabase
        .from("shops")
        .update({
          name: name.trim(),
          name_local: nameLocal.trim() || null,
          phone: phone.trim(),
          address: address.trim() || null,
          upi_id: upiId.trim() || null,
          upi_payee_name: upiPayeeName.trim() || name.trim(),
          accept_public_orders: acceptPublicOrders,
          allow_delivery: allowDelivery,
          gst_inclusive: gstInclusive,
          business_type: businessType,
          business_type_label: businessType === "custom" ? businessTypeLabel.trim() || null : null,
          default_locale: locale,
        })
        .eq("id", shop.id);
      if (updateErr) throw updateErr;
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save settings");
    } finally {
      setSaving(false);
    }
  }

  async function handleSubscribe() {
    setError(null);
    setSubscribing(true);
    try {
      const res = await fetch("/api/payments/razorpay/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shop_id: shop.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not create Razorpay subscription");
      if (data.short_url) {
        window.location.href = data.short_url;
      } else {
        setSaved(true);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Subscription error");
    } finally {
      setSubscribing(false);
    }
  }

  return (
    <div className="space-y-5 max-w-2xl">
      <h2 className="text-xl font-extrabold text-slate-900">{t("settings.title")}</h2>

      {/* QR Poster Shortcut */}
      <Link
        href="/settings/qr"
        className="flex items-center justify-between rounded-2xl border border-teal-200 bg-teal-50 p-4 hover:bg-teal-100/70 transition"
      >
        <div className="flex items-center gap-3">
          <QrCode className="h-6 w-6 text-teal-700" />
          <div>
            <p className="text-sm font-bold text-teal-950">Printable Shop QR Poster</p>
            <p className="text-xs text-teal-800">
              Customers scan to order at <code>/s/{shop.slug}</code>
            </p>
          </div>
        </div>
        <span className="text-sm font-bold text-teal-800">Open →</span>
      </Link>

      {/* Language selector */}
      {isOwner && (
        <ThemePickerSection
          shopId={shop.id}
          initialPreset={shop.theme_preset}
          initialBgUrl={shop.theme_bg_url}
          isWritable={isWritable}
        />
      )}

      {/* Notifications & Order Ring Settings */}
      <section className="card-3d rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500 text-slate-950">
              <BellRing className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                Phone Notifications &amp; Order Ring
              </h3>
              <p className="text-[11px] text-slate-500">
                Ring &amp; notify on every order, payment screenshot, payment received &amp; stock alert.
              </p>
            </div>
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
              notifStatus === "granted"
                ? "bg-emerald-100 text-emerald-800"
                : notifStatus === "denied"
                ? "bg-rose-100 text-rose-700"
                : "bg-amber-100 text-amber-800"
            }`}
          >
            {notifStatus === "granted"
              ? "Allowed"
              : notifStatus === "denied"
              ? "Blocked"
              : "Not Enabled"}
          </span>
        </div>
        {pushDiag && (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2">
                <p className="font-bold text-slate-600">Chrome / PWA Push</p>
                <p className={pushDiag.vapidConfigured ? "font-extrabold text-emerald-700" : "font-extrabold text-rose-600"}>
                  {pushDiag.vapidConfigured ? `Keys OK · ${pushDiag.webSubscriptions} phone(s)` : "VAPID keys missing"}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2">
                <p className="font-bold text-slate-600">Android APK (FCM)</p>
                <p className={pushDiag.fcmConfigured ? "font-extrabold text-emerald-700" : "font-extrabold text-rose-600"}>
                  {pushDiag.fcmConfigured
                    ? `Keys OK · ${pushDiag.nativeTokens} APK(s)`
                    : pushDiag.fcmError || "Firebase key missing"}
                </p>
              </div>
            </div>
            {(!pushDiag.tablesReady.push_subscriptions || !pushDiag.tablesReady.native_push_tokens) && (
              <p className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-[11px] font-bold text-rose-700">
                Database table missing in Supabase:{" "}
                {!pushDiag.tablesReady.push_subscriptions ? "run migration 0019 " : ""}
                {!pushDiag.tablesReady.native_push_tokens ? "run migration 0020" : ""}
              </p>
            )}
          </div>
        )}
        {notifMsg && (
          <p className="rounded-xl bg-teal-50 border border-teal-200 px-3 py-2 text-xs font-semibold text-teal-900">
            {notifMsg}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={handleEnableAndTestRing}>
            <BellRing className="h-4 w-4 text-amber-600" />
            <span>
              {notifStatus === "granted"
                ? "Test Ring Sound 🔔"
                : "Allow Notifications & Ring 🔔"}
            </span>
          </Button>
          <Button onClick={handleSendServerTestPush} disabled={sendingTestPush}>
            {sendingTestPush ? "Sending..." : "Send Closed-App Test Push"}
          </Button>
        </div>
      </section>

      <section className="card-3d rounded-2xl p-4 space-y-3">
        <h3 className="text-sm font-bold text-slate-900">{t("settings.languagePref")}</h3>
        <div className="flex gap-2">
          {LOCALES.map((loc) => (
            <button
              key={loc.code}
              type="button"
              onClick={() => setLocale(loc.code as Locale)}
              className={`rounded-xl border px-4 py-2.5 text-sm font-semibold min-h-[44px] ${
                locale === loc.code
                  ? "border-teal-700 bg-teal-50 text-teal-800"
                  : "border-slate-300 bg-white text-slate-700"
              }`}
            >
              {loc.nativeLabel}
            </button>
          ))}
        </div>
      </section>

      {/* Subscription & Renewal (Direct Platform UPI + Razorpay) */}
      <section
        id="plan"
        className="card-3d rounded-3xl p-4 sm:p-5 space-y-4 scroll-mt-20"
      >
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">{t("settings.plan")}</h3>
            <p className="text-sm text-slate-700 mt-0.5">
              Status:{" "}
              <strong
                className={`uppercase ${
                  isWritable ? "text-emerald-700" : "text-rose-700"
                }`}
              >
                {!isWritable ? "EXPIRED (READ-ONLY)" : shop.subscription_status}
              </strong>
              {shop.subscription_status === "trialing" &&
                isWritable &&
                (trialMinutesLeft !== undefined && trialMinutesLeft < 1440
                  ? ` · ${trialMinutesLeft} min left`
                  : ` · ${trialDaysLeft} days left`)}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              ₹{subscriptionPriceInr}/month per shop
              {!isWritable && " · Renew below to unlock billing & editing again."}
            </p>
          </div>
          {isOwner && shop.subscription_status !== "active" && razorpayEnabled && (
            <Button onClick={handleSubscribe} disabled={subscribing}>
              <CreditCard className="h-4 w-4" />
              <span>
                {subscribing ? "Opening..." : `Pay with Razorpay ₹${subscriptionPriceInr}/mo`}
              </span>
            </Button>
          )}
        </div>

        {isOwner &&
          (platformUpiId.trim() !== "" || Boolean(platformQrUrl)) &&
          shop.subscription_status === "active" &&
          isWritable && (
            <button
              type="button"
              onClick={() => setShowEarlyRenew((v) => !v)}
              className="rounded-xl border border-teal-300 bg-teal-50 px-3.5 py-2 text-xs font-extrabold text-teal-800 hover:bg-teal-100 cursor-pointer"
            >
              {showEarlyRenew ? "Hide Renewal QR" : "Renew Early / Send Payment Screenshot"}
            </button>
          )}

        {isOwner &&
          (platformUpiId.trim() !== "" || Boolean(platformQrUrl)) &&
          (shop.subscription_status !== "active" || !isWritable || showEarlyRenew) && (
            <PlatformUpiRenewCard
              shopId={shop.id}
              upiId={platformUpiId.trim()}
              payeeName={platformUpiName}
              amountInr={subscriptionPriceInr}
              whatsappPhone={platformWhatsapp}
              qrImageUrl={platformQrUrl}
              shopName={shop.name}
              shopSlug={shop.slug}
              ownerPhone={shop.phone}
              isExpired={!isWritable}
            />
          )}
      </section>

      {/* Shop & UPI details */}
      <form
        onSubmit={handleSaveShop}
        className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4"
      >
        <h3 className="text-sm font-bold text-slate-900">{t("settings.shopInfo")}</h3>

        {error && (
          <p className="rounded-xl bg-red-50 border border-red-200 p-2.5 text-xs font-medium text-red-700">
            {error}
          </p>
        )}
        {saved && (
          <p className="flex items-center gap-1.5 rounded-xl bg-teal-50 border border-teal-200 p-2.5 text-xs font-medium text-teal-800">
            <CheckCircle2 className="h-4 w-4" />
            {t("settings.saved")}
          </p>
        )}

        <Input
          label={t("onboarding.shopName")}
          value={name}
          onChange={(e) => setName(e.target.value)}
          disabled={!isOwner}
          required
        />
        <Input
          label={t("onboarding.shopNameLocal")}
          value={nameLocal}
          onChange={(e) => setNameLocal(e.target.value)}
          disabled={!isOwner}
        />
        <Input
          label={t("onboarding.phone")}
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          disabled={!isOwner}
          required
        />
        <Input
          label={t("onboarding.address")}
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          disabled={!isOwner}
        />

        <div className="space-y-2 border-t border-slate-100 pt-4">
          <label className="block text-xs font-bold text-slate-700">
            Shop / Business Type
          </label>
          <select
            value={businessType}
            disabled={!isOwner}
            onChange={(e) => setBusinessType(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium min-h-[44px]"
          >
            {BUSINESS_GROUPS.map((group) => (
              <optgroup key={group} label={group}>
                {BUSINESS_TYPES.filter((b) => b.group === group).map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          <p className="text-[11px] text-slate-500">
            {getBusinessType(businessType).description}
          </p>
          {businessType === "custom" && (
            <Input
              label="Custom Shop Category"
              value={businessTypeLabel}
              disabled={!isOwner}
              onChange={(e) => setBusinessTypeLabel(e.target.value)}
              placeholder="e.g. Organic Honey Store"
            />
          )}
        </div>

        <div className="border-t border-slate-100 pt-4 space-y-3">
          <h3 className="text-sm font-bold text-slate-900">{t("settings.upiInfo")}</h3>
          <Input
            label={t("onboarding.upiId")}
            value={upiId}
            onChange={(e) => setUpiId(e.target.value)}
            disabled={!isOwner}
            placeholder="shopname@okaxis"
          />
          <Input
            label="UPI Payee Name"
            value={upiPayeeName}
            onChange={(e) => setUpiPayeeName(e.target.value)}
            disabled={!isOwner}
          />
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={acceptPublicOrders}
              disabled={!isOwner}
              onChange={(e) => setAcceptPublicOrders(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-teal-700"
            />
            <span>Accept public QR orders</span>
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={allowDelivery}
              disabled={!isOwner}
              onChange={(e) => setAllowDelivery(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-teal-700"
            />
            <span>Offer home delivery option</span>
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={gstInclusive}
              disabled={!isOwner}
              onChange={(e) => setGstInclusive(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-teal-700"
            />
            <span>Product selling prices are GST-inclusive (standard MRP)</span>
          </label>
        </div>

        {isOwner && (
          <Button type="submit" disabled={saving}>
            {saving ? t("common.loading") : t("common.save")}
          </Button>
        )}
      </form>

      {isOwner && <StaffSection shopId={shop.id} isWritable={isWritable} />}

      {/* Change / Regenerate Account Password */}
      <form
        onSubmit={handleChangePassword}
        className="card-3d rounded-2xl p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <KeyRound className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                Change or Regenerate Password
              </h3>
              <p className="text-[11px] text-slate-500">
                Update your login password anytime without logging out.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={generateOwnerPassword}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-50 border border-teal-200 px-3 py-1.5 text-xs font-bold text-teal-800 hover:bg-teal-100 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Generate Password
          </button>
        </div>

        {pwErr && (
          <p className="rounded-xl bg-red-50 border border-red-200 p-2.5 text-xs font-semibold text-red-700">
            {pwErr}
          </p>
        )}
        {pwMsg && (
          <p className="rounded-xl bg-emerald-50 border border-emerald-200 p-2.5 text-xs font-bold text-emerald-800">
            {pwMsg}
          </p>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            label="New Password"
            type={showPw ? "text" : "password"}
            minLength={6}
            required
            value={newPw}
            onChange={(e) => setNewPw(e.target.value)}
            placeholder="At least 6 characters"
          />
          <Input
            label="Confirm New Password"
            type={showPw ? "text" : "password"}
            minLength={6}
            required
            value={confirmPw}
            onChange={(e) => setConfirmPw(e.target.value)}
            placeholder="Repeat new password"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" disabled={pwSaving}>
            {pwSaving ? "Updating..." : "Save New Password"}
          </Button>
          {newPw && (
            <>
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                {showPw ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                {showPw ? "Hide" : "Show"}
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(newPw);
                    setPwCopied(true);
                    setTimeout(() => setPwCopied(false), 2000);
                  } catch {
                    // Ignore
                  }
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5" />
                {pwCopied ? "Copied!" : "Copy"}
              </button>
            </>
          )}
        </div>
      </form>
    </div>
  );
}
