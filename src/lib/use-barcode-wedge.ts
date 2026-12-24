"use client";

import { useEffect, useRef } from "react";

interface BarcodeWedgeOptions {
  enabled?: boolean;
  onScan: (barcode: string) => void;
  minLength?: number;
  maxIntervalMs?: number;
}

/**
 * Captures barcode scans from USB / Bluetooth HID keyboard-wedge scanners.
 * Distinguishes rapid scanner input (< 60ms between chars ending in Enter)
 * from slow manual typing.
 */
export function useBarcodeWedge({
  enabled = true,
  onScan,
  minLength = 4,
  maxIntervalMs = 65,
}: BarcodeWedgeOptions) {
  const bufferRef = useRef("");
  const lastKeyTimeRef = useRef(0);
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  useEffect(() => {
    if (!enabled) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.ctrlKey || event.altKey || event.metaKey) return;

      const target = event.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);

      // Ignore slow typing inside text fields unless it's already a fast burst
      const now = Date.now();
      const delta = now - lastKeyTimeRef.current;

      if (event.key === "Enter") {
        const code = bufferRef.current.trim();
        bufferRef.current = "";
        lastKeyTimeRef.current = 0;

        if (code.length >= minLength && delta <= maxIntervalMs * 2) {
          event.preventDefault();
          onScanRef.current(code);
        }
        return;
      }

      if (event.key.length !== 1) return;

      if (delta > maxIntervalMs) {
        bufferRef.current = isEditable ? "" : event.key;
      } else {
        bufferRef.current += event.key;
      }
      lastKeyTimeRef.current = now;
    }

    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [enabled, minLength, maxIntervalMs]);
}

