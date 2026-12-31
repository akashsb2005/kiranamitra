"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BellRing, CheckCircle2, Volume2, VolumeX, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatINR } from "@/lib/money";

interface RingAlert {
  id: string;
  title: string;
  subtitle: string;
  detail: string;
  href: string;
  repeat: boolean;
  tone: "order" | "payment" | "alert";
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  const buf = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buf);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

/** Synthesizes distinct chimes (zero external MP3 needed) */
function playChime(audioCtx: AudioContext, tone: "order" | "payment" | "alert") {
  const now = audioCtx.currentTime;
  const seq =
    tone === "order"
      ? [880, 1174.66, 880, 1318.51]
      : tone === "payment"
      ? [659.25, 880, 1046.5]
      : [587.33, 440];
  const wave: OscillatorType = tone === "order" ? "triangle" : "sine";

  seq.forEach((freq, idx) => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, now + idx * 0.14);
    gain.gain.setValueAtTime(0.001, now + idx * 0.14);
    gain.gain.exponentialRampToValueAtTime(tone === "order" ? 0.34 : 0.24, now + idx * 0.14 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.13);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now + idx * 0.14);
    osc.stop(now + idx * 0.14 + 0.15);
  });
}

function alertTitleFromKey(key: string, payload: Record<string, unknown>): {
  title: string;
  body: string;
  href: string;
} {
  if (key === "alerts.lowStock" || key.includes("lowStock")) {
    return {
      title: "Low Stock Alert",
      body: `${payload.product_name || "Item"} is low (${payload.stock_qty ?? 0} left).`,
      href: "/products",
    };
  }
  if (key === "alerts.expiring" || key.includes("expir")) {
    return {
      title: "Expiry Alert",
      body: `${payload.product_name || "Item"} is expiring soon.`,
      href: "/stock-in",
    };
  }
  if (key.includes("iot") || key.includes("Weight")) {
    return {
      title: "IoT Scale Low Weight",
      body: `${payload.product_name || payload.label || "Stock bin"} is running low.`,
      href: "/iot",
    };
  }
  if (key.includes("subscription")) {
    return {
      title: "Plan / Subscription Alert",
      body: "Check your shop plan status in Settings.",
      href: "/settings#plan",
    };
  }
  return {
    title: "KiranaMitra Alert",
    body: String(payload.message || payload.product_name || "Open the app to review."),
    href: "/dashboard",
  };
}

export function OrderRingMonitor({ shopId }: { shopId: string }) {
  const router = useRouter();
  const [activeAlert, setActiveAlert] = useState<RingAlert | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [permState, setPermState] = useState<"unknown" | "granted" | "default" | "denied" | "unsupported">(
    "unknown"
  );
  const [showPromptModal, setShowPromptModal] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const ringTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const nativeListenersBoundRef = useRef(false);

  const stopRinging = useCallback(() => {
    if (ringTimerRef.current) {
      clearInterval(ringTimerRef.current);
      ringTimerRef.current = null;
    }
    try {
      navigator.vibrate?.(0);
    } catch {
      // Ignore
    }
  }, []);

  const ensureAudioCtx = useCallback(() => {
    if (typeof window === "undefined") return null;
    const AudioCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return null;
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtor();
    }
    if (audioCtxRef.current.state === "suspended") {
      audioCtxRef.current.resume().catch(() => {});
    }
    return audioCtxRef.current;
  }, []);

  const notifyDevice = useCallback(
    (alert: RingAlert) => {
      setActiveAlert(alert);

      try {
        navigator.vibrate?.(
          alert.repeat ? [450, 150, 450, 150, 700] : [250, 100, 250]
        );
      } catch {
        // Ignore
      }

      if (soundEnabled) {
        stopRinging();
        const playOnce = () => {
          const ctx = ensureAudioCtx();
          if (ctx) {
            try {
              playChime(ctx, alert.tone);
            } catch {
              // Autoplay blocked before first gesture
            }
          }
          if (alert.repeat) {
            try {
              navigator.vibrate?.([350, 150, 350]);
            } catch {
              // Ignore
            }
          }
        };
        playOnce();
        if (alert.repeat) {
          ringTimerRef.current = setInterval(playOnce, 2200);
        }
      }

      // Send real OS-level notification (shows in phone notification bar & lock screen)
      if (
        typeof window !== "undefined" &&
        "Notification" in window &&
        Notification.permission === "granted"
      ) {
        const opts: NotificationOptions = {
          body: `${alert.subtitle} · ${alert.detail}`,
          icon: "/icons/icon.svg",
          badge: "/icons/icon.svg",
          tag: `km-${alert.id}`,
          requireInteraction: alert.repeat,
          data: { url: alert.href },
        };
        if ("serviceWorker" in navigator) {
          navigator.serviceWorker.ready
            .then((reg) =>
              reg.showNotification(alert.title, {
                ...opts,
                renotify: true,
                vibrate: alert.repeat ? [500, 150, 500, 150, 700] : [250, 100, 250],
              } as NotificationOptions)
            )
            .catch(() => {
              try {
                new Notification(alert.title, opts);
              } catch {
                // Ignore
              }
            });
        } else {
          try {
            new Notification(alert.title, opts);
          } catch {
            // Ignore
          }
        }
      }
    },
    [ensureAudioCtx, soundEnabled, stopRinging]
  );

  const registerNativeFcmPush = useCallback(async (): Promise<boolean> => {
    try {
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
                addListener: (
                  event: string,
                  cb: (data: { value?: string; notification?: { data?: { url?: string } } }) => void
                ) => Promise<{ remove: () => void }>;
              };
            };
          };
        }
      ).Capacitor;

      if (!cap?.isNativePlatform?.() || !cap.Plugins?.PushNotifications) {
        return false;
      }

      const push = cap.Plugins.PushNotifications;
      let perm = await push.checkPermissions();
      if (perm.receive !== "granted") {
        perm = await push.requestPermissions();
      }
      if (perm.receive !== "granted") return false;

      if (!nativeListenersBoundRef.current) {
        nativeListenersBoundRef.current = true;
        await push.addListener("registration", async (token) => {
          if (!token.value) return;
          const res = await fetch("/api/push/native", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              shop_id: shopId,
              token: token.value,
              platform: cap.getPlatform?.() === "ios" ? "ios" : "android",
            }),
          }).catch(() => null);
          if (res && !res.ok) {
            nativeListenersBoundRef.current = false;
          }
        });

        await push.addListener("pushNotificationActionPerformed", (action) => {
          const url = action.notification?.data?.url || "/orders";
          router.push(url);
        });
      }

      await push.register();
      return true;
    } catch {
      return false;
    }
  }, [router, shopId]);

  const registerWebPush = useCallback(async (): Promise<boolean> => {
    const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
    if (!vapidKey || !("serviceWorker" in navigator) || !("PushManager" in window)) {
      return false;
    }
    try {
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidKey),
        });
      }
      const json = sub.toJSON();
      await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shop_id: shopId,
          endpoint: sub.endpoint,
          p256dh: json.keys?.p256dh,
          auth: json.keys?.auth,
        }),
      });
      return true;
    } catch {
      return false;
    }
  }, [shopId]);

  const handleEnableNotifications = useCallback(async () => {
    setStatusMsg(null);
    const ctx = ensureAudioCtx();
    if (ctx) {
      try {
        playChime(ctx, "payment");
        navigator.vibrate?.([220, 80, 220]);
      } catch {
        // Ignore
      }
    }

    const isNative = Boolean(
      (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()
    );

    if (isNative) {
      const nativeOk = await registerNativeFcmPush();
      setPermState(nativeOk ? "granted" : "denied");
      setShowPromptModal(false);
      localStorage.setItem("kirana_notif_prompted", "1");
      setStatusMsg(
        nativeOk
          ? "Notifications & Order Ring enabled! Your phone will ring on orders even when the app is closed."
          : "Notifications blocked in Android Settings. Allow KiranaMitra in Phone Settings → Notifications."
      );
      return;
    }

    if (typeof window === "undefined" || !("Notification" in window)) {
      setPermState("unsupported");
      setShowPromptModal(false);
      setStatusMsg("Order Ring works while open. Use Chrome Android for phone notifications.");
      return;
    }

    const result =
      Notification.permission === "granted"
        ? "granted"
        : await Notification.requestPermission();

    setPermState(result);
    setShowPromptModal(false);
    localStorage.setItem("kirana_notif_prompted", "1");

    if (result === "granted") {
      const webOk = await registerWebPush();
      setStatusMsg(
        webOk
          ? "Notifications & Order Ring enabled! Your phone will ring on orders even when the app is closed."
          : "Notifications & Order Ring allowed in your phone settings!"
      );
    } else if (result === "denied") {
      setStatusMsg(
        "Notifications were blocked. Open Phone Settings → Apps / Browser → Site Settings → Notifications → Allow KiranaMitra."
      );
    }
  }, [ensureAudioCtx, registerNativeFcmPush, registerWebPush]);

  // Prompt owner right after login on first visit if permission isn't granted yet
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (localStorage.getItem("kirana_order_ring_muted") === "1") {
      setSoundEnabled(false);
    }

    const isNative = Boolean(
      (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()
    );
    if (isNative) {
      registerNativeFcmPush()
        .then((ok) => setPermState(ok ? "granted" : "default"))
        .catch(() => {});
      const unlock = () => {
        ensureAudioCtx();
        window.removeEventListener("pointerdown", unlock);
      };
      window.addEventListener("pointerdown", unlock, { passive: true });
      return () => window.removeEventListener("pointerdown", unlock);
    }

    if (!("Notification" in window)) {
      setPermState("unsupported");
      return;
    }

    const current = Notification.permission;
    setPermState(current);

    if (current === "granted") {
      registerWebPush().catch(() => {});
    } else if (current === "default") {
      const snoozed = sessionStorage.getItem("kirana_notif_snoozed") === "1";
      if (!snoozed) {
        setShowPromptModal(true);
      }
    }

    const unlock = () => {
      ensureAudioCtx();
      window.removeEventListener("pointerdown", unlock);
    };
    window.addEventListener("pointerdown", unlock, { passive: true });
    return () => window.removeEventListener("pointerdown", unlock);
  }, [ensureAudioCtx, registerNativeFcmPush, registerWebPush]);

  // Real-time listeners for EVERY important shop notification:
  // 1) New QR Orders   2) UPI Payment Screenshots   3) Order Paid   4) Udhaar Payments   5) All App Alerts
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`global-ring-all-${shopId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "orders", filter: `shop_id=eq.${shopId}` },
        (payload) => {
          const row = payload.new as {
            id: string;
            order_number: string;
            customer_name: string;
            total_amount: number;
            payment_method: string;
            order_source?: string;
          };
          if (row.order_source === "phone" || row.order_source === "walk_in") return;
          const key = `ord-ins:${row.id}`;
          if (seenIdsRef.current.has(key)) return;
          seenIdsRef.current.add(key);

          notifyDevice({
            id: key,
            title: `New Order · ${row.order_number}`,
            subtitle: row.customer_name,
            detail: `${formatINR(Number(row.total_amount ?? 0))} (${(row.payment_method || "cash").toUpperCase()})`,
            href: "/orders",
            repeat: true,
            tone: "order",
          });
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "orders", filter: `shop_id=eq.${shopId}` },
        (payload) => {
          const oldRow = payload.old as {
            payment_proof_uploaded_at?: string | null;
            payment_status?: string;
          };
          const newRow = payload.new as {
            id: string;
            order_number: string;
            customer_name: string;
            total_amount: number;
            payment_method: string;
            payment_status?: string;
            payment_proof_uploaded_at?: string | null;
          };

          if (
            newRow.payment_proof_uploaded_at &&
            newRow.payment_proof_uploaded_at !== oldRow.payment_proof_uploaded_at
          ) {
            const key = `proof:${newRow.id}:${newRow.payment_proof_uploaded_at}`;
            if (seenIdsRef.current.has(key)) return;
            seenIdsRef.current.add(key);

            notifyDevice({
              id: key,
              title: `UPI Screenshot · ${newRow.order_number}`,
              subtitle: newRow.customer_name,
              detail: `${formatINR(Number(newRow.total_amount ?? 0))} — Verify now!`,
              href: "/orders",
              repeat: true,
              tone: "order",
            });
            return;
          }

          if (newRow.payment_status === "paid" && oldRow.payment_status !== "paid") {
            const key = `paid:${newRow.id}`;
            if (seenIdsRef.current.has(key)) return;
            seenIdsRef.current.add(key);

            notifyDevice({
              id: key,
              title: `Payment Confirmed · ${newRow.order_number}`,
              subtitle: newRow.customer_name,
              detail: `${formatINR(Number(newRow.total_amount ?? 0))} paid`,
              href: "/orders",
              repeat: false,
              tone: "payment",
            });
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "udhaar_ledger", filter: `shop_id=eq.${shopId}` },
        (payload) => {
          const row = payload.new as {
            id: string;
            entry_type: string;
            amount: number;
            payment_mode?: string | null;
            balance_after: number;
          };
          if (row.entry_type !== "credit_payment") return;
          const key = `pay:${row.id}`;
          if (seenIdsRef.current.has(key)) return;
          seenIdsRef.current.add(key);

          notifyDevice({
            id: key,
            title: `Payment Received · ${formatINR(Number(row.amount ?? 0))}`,
            subtitle: `Udhaar (${(row.payment_mode || "cash").toUpperCase()})`,
            detail: `Balance after: ${formatINR(Number(row.balance_after ?? 0))}`,
            href: "/udhaar",
            repeat: false,
            tone: "payment",
          });
        }
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "alerts", filter: `shop_id=eq.${shopId}` },
        (payload) => {
          const row = payload.new as {
            id: string;
            alert_type: string;
            title_key: string;
            payload?: Record<string, unknown>;
          };
          // Skip duplicate new_order alert (already rung loudly by orders INSERT)
          if (row.alert_type === "new_order") return;
          const key = `alert:${row.id}`;
          if (seenIdsRef.current.has(key)) return;
          seenIdsRef.current.add(key);

          const info = alertTitleFromKey(row.title_key || "", row.payload ?? {});
          notifyDevice({
            id: key,
            title: info.title,
            subtitle: info.body,
            detail: "Tap to view",
            href: info.href,
            repeat: false,
            tone: "alert",
          });
        }
      )
      .subscribe();

    // Reliable 6-second polling fallback so orders & UPI screenshots ALWAYS ring even if Realtime drops
    let lastCheckedAt = new Date().toISOString();
    let cancelled = false;

    async function pollNewEvents() {
      if (cancelled) return;
      const since = lastCheckedAt;
      const nowIso = new Date().toISOString();
      const { data: recentOrders } = await supabase
        .from("orders")
        .select(
          "id, order_number, customer_name, total_amount, payment_method, order_source, payment_proof_uploaded_at, created_at"
        )
        .eq("shop_id", shopId)
        .or(`created_at.gt.${since},payment_proof_uploaded_at.gt.${since}`)
        .order("created_at", { ascending: false })
        .limit(10);

      if (cancelled || !recentOrders) return;
      lastCheckedAt = nowIso;

      for (const row of recentOrders) {
        if (
          row.payment_proof_uploaded_at &&
          row.payment_proof_uploaded_at > since
        ) {
          const key = `proof:${row.id}:${row.payment_proof_uploaded_at}`;
          if (!seenIdsRef.current.has(key)) {
            seenIdsRef.current.add(key);
            notifyDevice({
              id: key,
              title: `UPI Screenshot · ${row.order_number}`,
              subtitle: row.customer_name,
              detail: `${formatINR(Number(row.total_amount ?? 0))} — Verify now!`,
              href: "/orders",
              repeat: true,
              tone: "order",
            });
          }
          continue;
        }
        if (
          row.created_at > since &&
          row.order_source !== "phone" &&
          row.order_source !== "walk_in"
        ) {
          const key = `ord-ins:${row.id}`;
          if (!seenIdsRef.current.has(key)) {
            seenIdsRef.current.add(key);
            notifyDevice({
              id: key,
              title: `New Order · ${row.order_number}`,
              subtitle: row.customer_name,
              detail: `${formatINR(Number(row.total_amount ?? 0))} (${(row.payment_method || "cash").toUpperCase()})`,
              href: "/orders",
              repeat: true,
              tone: "order",
            });
          }
        }
      }
    }

    const pollTimer = setInterval(() => {
      if (typeof document !== "undefined" && !document.hidden) {
        pollNewEvents().catch(() => {});
      }
    }, 6000);

    const onWake = () => {
      if (!document.hidden) pollNewEvents().catch(() => {});
    };
    window.addEventListener("focus", onWake);
    document.addEventListener("visibilitychange", onWake);

    return () => {
      cancelled = true;
      clearInterval(pollTimer);
      window.removeEventListener("focus", onWake);
      document.removeEventListener("visibilitychange", onWake);
      stopRinging();
      supabase.removeChannel(channel);
    };
  }, [notifyDevice, shopId, stopRinging]);

  function toggleMute() {
    setSoundEnabled((prev) => {
      const next = !prev;
      localStorage.setItem("kirana_order_ring_muted", next ? "0" : "1");
      if (!next) stopRinging();
      return next;
    });
  }

  return (
    <>
      {/* Post-Login Automatic Notification Permission Prompt */}
      {showPromptModal && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs no-print">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-2xl space-y-4">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-lg shadow-orange-500/30 animate-bounce">
              <BellRing className="h-8 w-8" />
            </div>
            <div>
              <h3 className="text-lg font-black text-slate-900">
                Allow Phone Notifications &amp; Order Ring?
              </h3>
              <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                Get instant ringing alerts on <strong>every new order</strong>,{" "}
                <strong>UPI payment screenshot</strong>, <strong>payment received</strong>, and{" "}
                <strong>low stock / expiry warning</strong> — updates your device notification
                settings automatically!
              </p>
            </div>
            <button
              type="button"
              onClick={handleEnableNotifications}
              className="w-full rounded-2xl bg-gradient-to-r from-teal-700 to-emerald-600 py-3.5 text-sm font-extrabold text-white shadow-lg hover:from-teal-600 hover:to-emerald-500 active:scale-[0.98] transition cursor-pointer"
            >
              Allow Notifications &amp; Ring 🔔
            </button>
            <button
              type="button"
              onClick={() => {
                sessionStorage.setItem("kirana_notif_snoozed", "1");
                setShowPromptModal(false);
              }}
              className="text-xs font-bold text-slate-500 hover:text-slate-700 cursor-pointer"
            >
              Not now (remind next time)
            </button>
          </div>
        </div>
      )}

      {/* Denied-permission recovery banner */}
      {permState === "denied" && !activeAlert && (
        <div className="mb-3 rounded-2xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-900 flex items-center justify-between gap-2 no-print">
          <span>
            Phone notifications are blocked. Open <strong>Phone Settings → Notifications</strong>{" "}
            and allow <strong>KiranaMitra</strong> to receive order rings.
          </span>
        </div>
      )}

      {/* Confirmation toast */}
      {statusMsg && !activeAlert && (
        <div className="mb-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-emerald-900 flex items-center justify-between gap-2 no-print">
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            {statusMsg}
          </span>
          <button type="button" onClick={() => setStatusMsg(null)} className="cursor-pointer">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Active Ringing / Notification Banner */}
      {activeAlert && (
        <div className="fixed inset-x-3 top-3 sm:left-auto sm:right-5 sm:top-5 sm:w-[390px] z-[85] rounded-3xl border-2 border-amber-400 bg-slate-950 text-white shadow-2xl p-4 no-print">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div
                className={`flex h-11 w-11 items-center justify-center rounded-2xl shrink-0 ${
                  activeAlert.tone === "order"
                    ? "bg-amber-500 text-slate-950 animate-bounce"
                    : activeAlert.tone === "payment"
                    ? "bg-emerald-500 text-slate-950"
                    : "bg-sky-500 text-white"
                }`}
              >
                <BellRing className="h-6 w-6" />
              </div>
              <div>
                <p className="text-[10px] font-black uppercase tracking-wider text-amber-300">
                  {activeAlert.tone === "order"
                    ? "Order Alert · Ringing"
                    : activeAlert.tone === "payment"
                    ? "Payment Update"
                    : "Shop Alert"}
                </p>
                <p className="text-base font-black leading-tight">{activeAlert.title}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={toggleMute}
              title={soundEnabled ? "Mute ring" : "Unmute ring"}
              className="rounded-xl bg-white/10 p-2 text-slate-200 hover:bg-white/20 cursor-pointer"
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
          </div>

          <p className="mt-2 text-xs text-slate-300">
            <strong className="text-white">{activeAlert.subtitle}</strong> · {activeAlert.detail}
          </p>

          <div className="mt-3.5 flex gap-2">
            <button
              type="button"
              onClick={() => {
                stopRinging();
                setActiveAlert(null);
              }}
              className="flex-1 rounded-2xl border border-white/20 bg-white/10 py-2.5 text-xs font-bold text-white hover:bg-white/20 cursor-pointer"
            >
              {activeAlert.repeat ? "Stop Ring" : "Close"}
            </button>
            <button
              type="button"
              onClick={() => {
                const href = activeAlert.href;
                stopRinging();
                setActiveAlert(null);
                router.push(href);
                router.refresh();
              }}
              className="flex-[2] rounded-2xl bg-emerald-500 py-2.5 text-xs font-black text-slate-950 hover:bg-emerald-400 cursor-pointer"
            >
              Open Now →
            </button>
          </div>
        </div>
      )}
    </>
  );
}
