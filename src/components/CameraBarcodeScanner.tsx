"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { Camera, X } from "lucide-react";
import { Button } from "@/components/ui/Button";

interface CameraBarcodeScannerProps {
  onDetected: (barcode: string) => void;
  onClose: () => void;
}

/**
 * Dynamically loads html5-qrcode only when the user opens the camera scanner,
 * keeping initial JS bundle tiny for low-end Android phones.
 */
export function CameraBarcodeScanner({ onDetected, onClose }: CameraBarcodeScannerProps) {
  const reactId = useId().replace(/:/g, "");
  const containerId = `barcode-reader-${reactId}`;
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(true);
  const firedRef = useRef(false);

  useEffect(() => {
    let active = true;
    let scanner: {
      stop: () => Promise<void>;
      clear: () => void;
    } | null = null;

    async function start() {
      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        if (!active) return;

        const instance = new Html5Qrcode(containerId, { verbose: false });
        scanner = instance;

        await instance.start(
          { facingMode: "environment" },
          {
            fps: 10,
            qrbox: { width: 240, height: 140 },
          },
          (decodedText) => {
            if (firedRef.current) return;
            firedRef.current = true;
            if (navigator.vibrate) navigator.vibrate(60);
            onDetected(decodedText.trim());
          },
          () => {
            // Ignore per-frame decode misses
          }
        );

        if (active) setStarting(false);
      } catch (err) {
        if (active) {
          setStarting(false);
          setError(
            err instanceof Error
              ? err.message
              : "Could not access camera. Check browser camera permission."
          );
        }
      }
    }

    start();

    return () => {
      active = false;
      if (scanner) {
        scanner
          .stop()
          .then(() => scanner?.clear())
          .catch(() => {
            // Already stopped
          });
      }
    };
  }, [containerId, onDetected]);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-sm overflow-hidden rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Camera className="h-4 w-4 text-teal-700" />
            <span>Scan Barcode</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close scanner"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="relative bg-slate-900 min-h-[260px] flex items-center justify-center">
          <div id={containerId} className="w-full" />
          {starting && !error && (
            <p className="absolute text-xs font-medium text-white">Starting camera...</p>
          )}
          {error && (
            <div className="p-5 text-center text-sm text-red-200">
              <p>{error}</p>
            </div>
          )}
        </div>

        <div className="flex justify-end border-t border-slate-200 p-3">
          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}

