"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BellRing, Volume2, VolumeX, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatINR } from "@/lib/money";

interface RingAlert {
  id: string;
  orderNumber: string;
  customerName: string;
  totalAmount: number;
  paymentMethod: string;
  reason: "new_order" | "upi_proof";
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

/** Synthesizes a bright, attention-grabbing shop-counter ring chime (zero external MP3 needed) */
function playRingBurst(audioCtx: AudioContext) {
  const now = audioCtx.currentTime;
  const notes = [880, 1174.66, 880, 1318.51];
  notes.forEach((freq, idx) => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, now + idx * 0.14);
    gain.gain.setValueAtTime(0.001, now + idx * 0.14);
    gain.gain.exponentialRampToValueAtTime(0.32, now + idx * 0.14 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.13);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now + idx * 0.14);
    osc.stop(now + idx * 0.14 + 0.15);
  });
}

export function OrderRingMonitor({ shopId }: { shopId: string }) {
  const router = useRouter();
  const [activeAlert, setActiveAlert] = useState<RingAlert | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [pushReady, setPushReady] = useState<"unknown" | "enabled" | "prompt" | "unsupported">(
    "unknown"
  );
  const [setupHint, setSetupHint] = useState<string | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const ringTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const seenIdsRef = useRef<Set<string>>(new Set());

  const stopRinging = useCallback(() => {
    if (ringTimerRef.current) {
      clearInterval(ringTimerRef.current);
      ringTimerRef.current = null;
    }
    try {
      navigator.vibrate?.(0);
    } catch {
      // Ignore if unsupported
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

  const triggerRing = useCallback(
    (alert: RingAlert) => {
      setActiveAlert(alert);

      // Vibrate phone strongly on Android
      try {
        navigator.vibrate?.([450, 150, 450, 150, 700]);
      } catch {
        // Ignore
      }

      // Repeating chime until owner dismisses or opens Orders
      if (soundEnabled) {
        stopRinging();
        const playOnce = () => {
          const ctx = ensureAudioCtx();
          if (ctx) {
            try {
              playRingBurst(ctx);
            } catch {
              // Autoplay blocked before first tap
            }
          }
          try {
            navigator.vibrate?.([350, 150, 350]);
          } catch {
            // Ignore
          }
        };
        playOnce();
        ringTimerRef.current = setInterval(playOnce, 2200);
      }

      // OS-level notification (shows when minimized / screen locked)
      if (
        typeof window !== "undefined" &&
        "Notification" in window &&
        Notification.permission === "granted" &&
        "serviceWorker" in navigator
      ) {
        navigator.serviceWorker.ready
          .then((reg) =>
            reg.showNotification(
              alert.reason === "upi_proof"
                ? `Payment Screenshot · ${alert.orderNumber}`
                : `New Order · ${alert.orderNumber}`,
              {
                body: `${alert.customerName} · ${formatINR(alert.totalAmount)} (${alert.paymentMethod.toUpperCase()})`,
                icon: "/icons/icon.svg",
                badge: "/icons/icon.svg",
                tag: `order-${alert.id}-${alert.reason}`,
                renotify: true,
                requireInteraction: true,
                vibrate: [500, 150, 500, 150, 700],
                data: { url: "/orders" },
              } as NotificationOptions
            )
          )
          .catch(() => {});
      }
    },
    [ensureAudioCtx, soundEnabled, stopRinging]
  );

  // Register closed-app Web Push subscription
  const enableAlertsAndPush = useCallback(
    async (testChime = false) => {
      setSetupHint(null);
      const ctx = ensureAudioCtx();
      if (testChime && ctx) {
        try {
          playRingBurst(ctx);
          navigator.vibrate?.([300, 100, 300]);
        } catch {
          // Ignore
        }
      }

      if (typeof window === "undefined" || !("Notification" in window)) {
        setPushReady("unsupported");
        setSetupHint("Ring sound works while open. Use Chrome Android for background alerts.");
        return;
      }

      const perm =
        Notification.permission === "granted"
          ? "granted"
          : await Notification.requestPermission();
      if (perm !== "granted") {
        setPushReady("prompt");
        setSetupHint("Allow notifications in phone settings to get order alerts when screen is off.");
        return;
      }

      // Check if server has VAPID keys configured for true closed-app push
      const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
      if (!vapidKey || !("serviceWorker" in navigator) || !("PushManager" in window)) {
        setPushReady("enabled");
        setSetupHint(
          testChime
            ? "Ring chime & notifications enabled! (Add VAPID keys in Vercel to wake completely closed Chrome.)"
            : null
        );
        return;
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
        setPushReady("enabled");
        setSetupHint(testChime ? "Closed-app Push & Order Ring are active! 🔔" : null);
      } catch {
        setPushReady("enabled");
        setSetupHint("Ring enabled! Closed-app push needs HTTPS & VAPID keys.");
      }
    },
    [ensureAudioCtx, shopId]
  );

  // Check initial notification permission + silently sync existing push sub
  useEffect(() => {
    if (typeof window === "undefined") return;
    const savedMute = localStorage.getItem("kirana_order_ring_muted");
    if (savedMute === "1") setSoundEnabled(false);

    if (!("Notification" in window)) {
      setPushReady("unsupported");
      return;
    }
    if (Notification.permission === "granted") {
      setPushReady("enabled");
      // Auto-sync push subscription in background if VAPID key exists
      enableAlertsAndPush(false).catch(() => {});
    } else {
      setPushReady("prompt");
    }

    // Unlock AudioContext on first user gesture anywhere in the app
    const unlock = () => {
      ensureAudioCtx();
      window.removeEventListener("pointerdown", unlock);
    };
    window.addEventListener("pointerdown", unlock, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
    };
  }, [enableAlertsAndPush, ensureAudioCtx]);

  // Global Supabase Realtime subscription for new orders & UPI screenshot uploads
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`global-order-ring-${shopId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "orders",
          filter: `shop_id=eq.${shopId}`,
        },
        (payload) => {
          const row = payload.new as {
            id: string;
            order_number: string;
            customer_name: string;
            total_amount: number;
            payment_method: string;
            order_source?: string;
          };
          const key = `ins:${row.id}`;
          if (seenIdsRef.current.has(key)) return;
          seenIdsRef.current.add(key);

          // Ring loudly on incoming QR orders (skip ringing on owner's own manual phone entry)
          if (row.order_source === "phone" || row.order_source === "walk_in") return;

          triggerRing({
            id: row.id,
            orderNumber: row.order_number,
            customerName: row.customer_name,
            totalAmount: Number(row.total_amount ?? 0),
            paymentMethod: row.payment_method || "cash",
            reason: "new_order",
          });
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "orders",
          filter: `shop_id=eq.${shopId}`,
        },
        (payload) => {
          const oldRow = payload.old as { payment_proof_uploaded_at?: string | null };
          const newRow = payload.new as {
            id: string;
            order_number: string;
            customer_name: string;
            total_amount: number;
            payment_method: string;
            payment_proof_uploaded_at?: string | null;
          };
          if (
            newRow.payment_proof_uploaded_at &&
            newRow.payment_proof_uploaded_at !== oldRow.payment_proof_uploaded_at
          ) {
            const key = `proof:${newRow.id}:${newRow.payment_proof_uploaded_at}`;
            if (seenIdsRef.current.has(key)) return;
            seenIdsRef.current.add(key);

            triggerRing({
              id: newRow.id,
              orderNumber: newRow.order_number,
              customerName: newRow.customer_name,
              totalAmount: Number(newRow.total_amount ?? 0),
              paymentMethod: newRow.payment_method || "upi",
              reason: "upi_proof",
            });
          }
        }
      )
      .subscribe();

    return () => {
      stopRinging();
      supabase.removeChannel(channel);
    };
  }, [shopId, stopRinging, triggerRing]);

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
      {/* Subtle one-tap prompt to enable phone ringing & closed-app push notifications */}
      {pushReady === "prompt" && !activeAlert && (
        <div className="mb-3 rounded-2xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs no-print">
          <span className="font-bold text-amber-950 flex items-center gap-1.5">
            <BellRing className="h-4 w-4 text-amber-600 shrink-0" />
            Turn on Order Ring &amp; Alerts so your phone rings on every new order!
          </span>
          <button
            type="button"
            onClick={() => enableAlertsAndPush(true)}
            className="rounded-xl bg-amber-500 px-3 py-1.5 font-extrabold text-slate-950 hover:bg-amber-400 active:scale-95 transition cursor-pointer"
          >
            Enable Ring 🔔
          </button>
        </div>
      )}

      {setupHint && !activeAlert && (
        <div className="mb-3 rounded-2xl border border-teal-200 bg-teal-50 px-3.5 py-2 text-xs font-semibold text-teal-900 flex items-center justify-between gap-2 no-print">
          <span>{setupHint}</span>
          <button type="button" onClick={() => setSetupHint(null)} className="cursor-pointer">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Full-priority Ringing Incoming Order Alert Modal */}
      {activeAlert && (
        <div className="fixed inset-x-3 top-3 sm:left-auto sm:right-5 sm:top-5 sm:w-[390px] z-[80] rounded-3xl border-2 border-amber-400 bg-slate-950 text-white shadow-2xl p-4 animate-pulse-once no-print">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-500 text-slate-950 animate-bounce shrink-0">
                <BellRing className="h-6 w-6" />
              </div>
              <div>
                <p className="text-[10px] font-black uppercase tracking-wider text-amber-300">
                  {activeAlert.reason === "upi_proof"
                    ? "UPI Payment Screenshot Received!"
                    : "New Order Ringing!"}
                </p>
                <p className="text-lg font-black leading-tight">
                  {activeAlert.orderNumber} · {formatINR(activeAlert.totalAmount)}
                </p>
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
            Customer: <strong className="text-white">{activeAlert.customerName}</strong> ·{" "}
            {activeAlert.paymentMethod.toUpperCase()}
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
              Stop Ring
            </button>
            <button
              type="button"
              onClick={() => {
                stopRinging();
                setActiveAlert(null);
                router.push("/orders");
                router.refresh();
              }}
              className="flex-[2] rounded-2xl bg-emerald-500 py-2.5 text-xs font-black text-slate-950 hover:bg-emerald-400 cursor-pointer"
            >
              Open Orders Now →
            </button>
          </div>
        </div>
      )}
    </>
  );
}
