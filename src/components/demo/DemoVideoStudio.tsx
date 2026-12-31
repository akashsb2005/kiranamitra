"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Download,
  Languages,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Sparkles,
  Store,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  DEMO_CHAPTERS,
  TOTAL_DEMO_SECONDS,
  type DemoChapter,
  type DemoLang,
} from "@/components/demo/demoChapters";
import { Button } from "@/components/ui/Button";

const W = 1280;
const H = 720;
const FONT = 'system-ui, -apple-system, "Noto Sans Kannada", "Tunga", sans-serif';

function rr(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function easeOut(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxW: number,
  lineH: number,
  maxLines = 4
): number {
  const words = text.split(" ");
  let line = "";
  let cy = y;
  let used = 0;
  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxW && line) {
      used++;
      if (used >= maxLines) {
        ctx.fillText(`${line}…`, x, cy);
        return cy + lineH;
      }
      ctx.fillText(line, x, cy);
      line = words[i];
      cy += lineH;
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, x, cy);
    cy += lineH;
  }
  return cy;
}

function card(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill = "#ffffff",
  stroke = "#e2e8f0",
  r = 24
) {
  ctx.save();
  ctx.shadowColor = "rgba(2,6,23,0.4)";
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 12;
  rr(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
  rr(ctx, x, y, w, h, r);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function pill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  bg: string,
  color: string,
  padX = 12,
  fs = 12
) {
  ctx.font = `700 ${fs}px ${FONT}`;
  const tw = ctx.measureText(text).width;
  const pw = tw + padX * 2;
  const ph = fs + 14;
  rr(ctx, x, y, pw, ph, ph / 2);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.fillStyle = color;
  ctx.fillText(text, x + padX, y + fs + 4);
  return pw;
}

function tap(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, color: string) {
  const p = (t * 0.9) % 1;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = (1 - p) * 0.9;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, 8 + p * 28, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(x, y, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.restore();
}

function phone(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  title: string,
  accent: string
) {
  card(ctx, x, y, w, h, "#0f172a", "rgba(148,163,184,0.4)", 34);
  rr(ctx, x + 8, y + 8, w - 16, h - 16, 26);
  ctx.fillStyle = "#f8fafc";
  ctx.fill();
  rr(ctx, x + w / 2 - 38, y + 14, 76, 13, 6.5);
  ctx.fillStyle = "#0f172a";
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(x + 8, y + 34, w - 16, 40);
  ctx.fillStyle = "#e2e8f0";
  ctx.fillRect(x + 8, y + 74, w - 16, 1);
  rr(ctx, x + 20, y + 42, 24, 24, 7);
  ctx.fillStyle = accent;
  ctx.fill();
  ctx.fillStyle = "#0f172a";
  ctx.font = `800 13px ${FONT}`;
  ctx.fillText(title, x + 52, y + 59);
}

function boxField(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  label: string,
  value: string,
  highlight = false
) {
  ctx.fillStyle = "#475569";
  ctx.font = `700 11.5px ${FONT}`;
  ctx.fillText(label, x, y);
  rr(ctx, x, y + 6, w, 38, 11);
  ctx.fillStyle = highlight ? "#f0fdfa" : "#f8fafc";
  ctx.fill();
  ctx.strokeStyle = highlight ? "#0d9488" : "#cbd5e1";
  ctx.lineWidth = highlight ? 2 : 1.1;
  ctx.stroke();
  ctx.fillStyle = "#0f172a";
  ctx.font = `700 13px ${FONT}`;
  ctx.fillText(value, x + 12, y + 30);
}

function drawQr(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  rr(ctx, x, y, size, size, 14);
  ctx.fillStyle = "#fff";
  ctx.fill();
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 2;
  ctx.stroke();
  const n = 11;
  const pad = 12;
  const s = (size - pad * 2) / n;
  ctx.fillStyle = "#0f172a";
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const corner = (r < 3 && c < 3) || (r < 3 && c >= n - 3) || (r >= n - 3 && c < 3);
      if (corner || (r * 31 + c * 17 + r * c * 7) % 10 < 5) {
        ctx.fillRect(x + pad + c * s, y + pad + r * s, s - 1.5, s - 1.5);
      }
    }
  }
}

function drawScene(ctx: CanvasRenderingContext2D, ch: DemoChapter, lt: number, gt: number) {
  const enter = easeOut(lt / 0.55);
  const rx = 636;
  const ry = 88 + (1 - enter) * 18 + Math.sin(gt * 1.3) * 3;
  const cw = 592;
  const chH = 428;

  ctx.save();
  ctx.globalAlpha = enter;

  switch (ch.scene) {
    case "apk_download": {
      phone(ctx, rx + 132, ry, 328, chH, "WhatsApp", "#10b981");
      const px = rx + 150;
      const py = ry + 86;
      rr(ctx, px, py, 292, 118, 16);
      ctx.fillStyle = "#dcfce7";
      ctx.fill();
      ctx.fillStyle = "#065f46";
      ctx.font = `800 13px ${FONT}`;
      ctx.fillText("KiranaMitra Android App", px + 14, py + 26);
      ctx.fillStyle = "#0f172a";
      ctx.font = `700 12px ${FONT}`;
      ctx.fillText("KiranaMitra-Release.apk", px + 14, py + 50);
      ctx.fillStyle = "#475569";
      ctx.font = `600 11px ${FONT}`;
      ctx.fillText("Safe · Signed · Works on Android", px + 14, py + 70);
      pill(ctx, px + 14, py + 80, "⬇ Download APK", "#0f766e", "#fff", 16, 12);

      // Chrome prompt card
      rr(ctx, px, py + 142, 292, 120, 16);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.strokeStyle = "#cbd5e1";
      ctx.stroke();
      ctx.fillStyle = "#0f172a";
      ctx.font = `800 13px ${FONT}`;
      ctx.fillText("File might be harmful?", px + 14, py + 168);
      ctx.fillStyle = "#64748b";
      ctx.font = `600 11px ${FONT}`;
      ctx.fillText("Normal for direct APK downloads.", px + 14, py + 190);
      pill(ctx, px + 132, py + 214, "Download anyway", "#0284c7", "#fff", 14, 11.5);

      const pct = Math.min(100, Math.round(((lt % 6) / 4.5) * 100));
      rr(ctx, px, py + 284, 292, 18, 9);
      ctx.fillStyle = "#e2e8f0";
      ctx.fill();
      rr(ctx, px, py + 284, Math.max(18, (292 * pct) / 100), 18, 9);
      ctx.fillStyle = "#10b981";
      ctx.fill();
      ctx.fillStyle = "#065f46";
      ctx.font = `800 12px ${FONT}`;
      ctx.fillText(`Downloading… ${pct}%`, px + 88, py + 322);
      tap(ctx, px + 210, py + 228, lt, "#38bdf8");
      break;
    }

    case "apk_install": {
      phone(ctx, rx + 132, ry, 328, chH, "Install App", "#14b8a6");
      const px = rx + 150;
      const py = ry + 86;
      const steps = [
        ["1. Open Downloads", "Tap KiranaMitra-Release.apk", "#f0fdfa", "#0d9488"],
        ["2. Allow from this source", "Switch toggle ON once → Back", "#fffbeb", "#f59e0b"],
        ["3. Tap 'Install'", "Then tap 'Open' to launch!", "#ecfdf5", "#10b981"],
      ];
      steps.forEach(([t, s, bg, bd], i) => {
        const sy = py + i * 78;
        rr(ctx, px, sy, 292, 64, 14);
        ctx.fillStyle = bg;
        ctx.fill();
        ctx.strokeStyle = bd;
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.fillStyle = "#0f172a";
        ctx.font = `800 13px ${FONT}`;
        ctx.fillText(t, px + 14, sy + 26);
        ctx.fillStyle = "#475569";
        ctx.font = `600 11.5px ${FONT}`;
        ctx.fillText(s, px + 14, sy + 46);
      });
      // App icon preview
      rr(ctx, px + 108, py + 248, 76, 76, 20);
      ctx.fillStyle = "#0f766e";
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = `900 22px ${FONT}`;
      ctx.fillText("KM", px + 128, py + 294);
      tap(ctx, px + 146, py + 286, lt, "#5eead4");
      break;
    }

    case "first_open_lang": {
      phone(ctx, rx + 132, ry, 328, chH, "KiranaMitra", "#06b6d4");
      const px = rx + 150;
      const py = ry + 86;
      pill(ctx, px + 162, py - 4, "EN | ಕನ್ನಡ", "#0f766e", "#fff", 14, 12);
      ctx.fillStyle = "#0f172a";
      ctx.font = `900 20px ${FONT}`;
      wrapText(ctx, "Run your retail or wholesale shop smarter!", px, py + 56, 288, 26, 2);
      ctx.fillStyle = "#475569";
      ctx.font = `600 12px ${FONT}`;
      wrapText(ctx, "Billing · Stock · QR Orders · Udhaar · Reports", px, py + 116, 288, 18, 2);
      rr(ctx, px, py + 164, 292, 50, 14);
      ctx.fillStyle = "#0f766e";
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = `800 14px ${FONT}`;
      ctx.fillText("Start 3-day free trial →", px + 56, py + 195);
      rr(ctx, px, py + 226, 292, 46, 14);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.strokeStyle = "#cbd5e1";
      ctx.stroke();
      ctx.fillStyle = "#0f172a";
      ctx.font = `700 14px ${FONT}`;
      ctx.fillText("Shop owner login", px + 84, py + 254);
      rr(ctx, px, py + 286, 292, 42, 12);
      ctx.fillStyle = "#f0fdfa";
      ctx.fill();
      ctx.fillStyle = "#0f766e";
      ctx.font = `700 12px ${FONT}`;
      ctx.fillText("▶ Watch Demo Video", px + 82, py + 312);
      tap(ctx, px + 216, py + 10, lt, "#f59e0b");
      break;
    }

    case "create_account": {
      card(ctx, rx + 76, ry + 4, 440, 418, "#fff", "#e2e8f0", 26);
      pill(ctx, rx + 104, ry + 26, "SIGN IN", "#f1f5f9", "#475569", 24, 12);
      pill(ctx, rx + 222, ry + 26, "SIGN UP (NEW)", "#0f766e", "#fff", 24, 12);
      boxField(ctx, rx + 104, ry + 86, 384, "Full Name", "Ramesh Shetty");
      boxField(ctx, rx + 104, ry + 150, 384, "Email Address", "ramesh.shop@gmail.com");
      boxField(ctx, rx + 104, ry + 214, 384, "Create Password", "••••••••");
      rr(ctx, rx + 104, ry + 288, 384, 50, 15);
      ctx.fillStyle = "#0f766e";
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = `800 16px ${FONT}`;
      ctx.fillText("Create Account →", rx + 222, ry + 319);
      ctx.fillStyle = "#059669";
      ctx.font = `700 12.5px ${FONT}`;
      ctx.fillText("✓ No email link waiting! Opens Shop Setup directly.", rx + 122, ry + 372);
      tap(ctx, rx + 350, ry + 313, lt, "#5eead4");
      break;
    }

    case "signin_remember": {
      card(ctx, rx + 76, ry + 4, 440, 418, "#fff", "#e2e8f0", 26);
      pill(ctx, rx + 104, ry + 26, "SIGN IN", "#0f766e", "#fff", 24, 12);
      pill(ctx, rx + 222, ry + 26, "SIGN UP", "#f1f5f9", "#475569", 24, 12);
      boxField(ctx, rx + 104, ry + 94, 384, "Registered Email", "ramesh.shop@gmail.com");
      boxField(ctx, rx + 104, ry + 162, 384, "Password", "••••••••");
      rr(ctx, rx + 104, ry + 236, 384, 50, 15);
      ctx.fillStyle = "#0f766e";
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = `800 16px ${FONT}`;
      ctx.fillText("Sign In → Straight to Dashboard", rx + 174, ry + 267);
      rr(ctx, rx + 104, ry + 308, 384, 82, 16);
      ctx.fillStyle = "#f0fdfa";
      ctx.fill();
      ctx.fillStyle = "#0f766e";
      ctx.font = `800 13px ${FONT}`;
      ctx.fillText("✓ Never re-asks Shop Setup details!", rx + 124, ry + 338);
      ctx.fillStyle = "#334155";
      ctx.font = `600 12px ${FONT}`;
      ctx.fillText("Closing app keeps you logged in for 365 days.", rx + 124, ry + 366);
      tap(ctx, rx + 390, ry + 261, lt, "#5eead4");
      break;
    }

    case "onboarding": {
      card(ctx, rx, ry, cw, chH, "#fff", "#e2e8f0", 26);
      ctx.fillStyle = "#0f172a";
      ctx.font = `800 19px ${FONT}`;
      ctx.fillText("Set up your shop (1 time only)", rx + 26, ry + 38);
      boxField(ctx, rx + 26, ry + 58, 260, "Shop Name", "Sri Lakshmi Spices");
      boxField(ctx, rx + 306, ry + 58, 260, "Kannada Name (Optional)", "ಶ್ರೀ ಲಕ್ಷ್ಮಿ ಮಸಾಲೆ");
      boxField(ctx, rx + 26, ry + 122, 540, "Shop / Business Type (16 choices)", "Wholesale Spice & Dry Fruits Merchant ▾", true);
      boxField(ctx, rx + 26, ry + 186, 260, "Shop Link (QR)", "/s/sri-lakshmi");
      boxField(ctx, rx + 306, ry + 186, 260, "Phone (10 digits)", "9845012345");
      boxField(ctx, rx + 26, ry + 250, 260, "UPI ID (Optional)", "lakshmi@okaxis");
      boxField(ctx, rx + 306, ry + 250, 260, "City / Pincode", "Bengaluru · 560011");
      ctx.fillStyle = "#059669";
      ctx.font = `700 12.5px ${FONT}`;
      ctx.fillText("☑ Auto-add starter categories (Whole Spices, Chillies, Dry Fruits...)", rx + 26, ry + 336);
      rr(ctx, rx + 26, ry + 354, cw - 52, 48, 14);
      ctx.fillStyle = "#0f766e";
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = `800 16px ${FONT}`;
      ctx.fillText("Create Shop & Start Free Trial →", rx + 162, ry + 384);
      tap(ctx, rx + 470, ry + 378, lt, "#5eead4");
      break;
    }

    case "dashboard": {
      card(ctx, rx, ry, cw, chH, "#f8fafc", "#e2e8f0", 26);
      // Real hero strip
      rr(ctx, rx + 18, ry + 16, cw - 36, 72, 18);
      ctx.fillStyle = "#042f2e";
      ctx.fill();
      ctx.fillStyle = "#5eead4";
      ctx.font = `700 11px ${FONT}`;
      ctx.fillText("✨ Sri Lakshmi Spices · Welcome back!", rx + 34, ry + 42);
      ctx.fillStyle = "#fff";
      ctx.font = `800 18px ${FONT}`;
      ctx.fillText("4 low stock · 2 expiring within 30 days", rx + 34, ry + 68);
      pill(ctx, rx + 436, ry + 34, "Billing", "#fff", "#0f766e", 22, 13);

      // REAL 4 KPI Cards from dashboard/page.tsx
      const kpis = [
        ["Total Products", "148", "#0f172a"],
        ["Low Stock Items", "4", "#b45309"],
        ["Expiring (30d)", "2", "#be123c"],
        ["Stock Cost Value", "₹84,250", "#065f46"],
      ];
      kpis.forEach(([l, v, c], i) => {
        const kx = rx + 18 + (i % 2) * 282;
        const ky = ry + 104 + Math.floor(i / 2) * 86;
        rr(ctx, kx, ky, 272, 74, 16);
        ctx.fillStyle = "#fff";
        ctx.fill();
        ctx.strokeStyle = "#e2e8f0";
        ctx.stroke();
        ctx.fillStyle = "#64748b";
        ctx.font = `700 11.5px ${FONT}`;
        ctx.fillText(l, kx + 16, ky + 26);
        ctx.fillStyle = c;
        ctx.font = `900 22px ${FONT}`;
        ctx.fillText(v, kx + 16, ky + 58);
      });

      // 6 Quick Actions
      ctx.fillStyle = "#334155";
      ctx.font = `800 12px ${FONT}`;
      ctx.fillText("Quick Actions:", rx + 18, ry + 298);
      ["Billing", "Orders", "Receive Stock", "Add Product", "Udhaar", "Shop QR"].forEach((nm, i) => {
        const qx = rx + 18 + (i % 3) * 188;
        const qy = ry + 308 + Math.floor(i / 3) * 44;
        rr(ctx, qx, qy, 178, 36, 10);
        ctx.fillStyle = i === 0 ? "#0f766e" : i === 1 ? "#ea580c" : "#ffffff";
        ctx.fill();
        ctx.strokeStyle = i < 2 ? "transparent" : "#cbd5e1";
        ctx.stroke();
        ctx.fillStyle = i < 2 ? "#fff" : "#0f172a";
        ctx.font = `700 12px ${FONT}`;
        ctx.fillText(nm, qx + 14, qy + 23);
      });
      ctx.fillStyle = "#64748b";
      ctx.font = `600 11px ${FONT}`;
      ctx.fillText("Phone Bottom Bar: Home · Billing · Orders · Products · Udhaar  |  Top: Bell + EN/ಕ", rx + 18, ry + 412);
      break;
    }

    case "products_add": {
      card(ctx, rx, ry, cw, chH, "#fff", "#e2e8f0", 26);
      ctx.fillStyle = "#0f172a";
      ctx.font = `800 20px ${FONT}`;
      ctx.fillText("+ Add Product", rx + 26, ry + 38);
      pill(ctx, rx + 418, ry + 16, "21 UNITS", "#dcfce7", "#166534", 14, 11);
      boxField(ctx, rx + 26, ry + 58, 260, "Name (English)", "Guntur Red Chilli");
      boxField(ctx, rx + 306, ry + 58, 260, "Name (ಕನ್ನಡ Optional)", "ಗುಂಟೂರು ಮೆಣಸಿನಕಾಯಿ");
      boxField(ctx, rx + 26, ry + 124, 260, "Brand (Optional)", "Everest / Farm Direct");
      boxField(ctx, rx + 306, ry + 124, 260, "HSN Code (GST)", "0904");
      boxField(ctx, rx + 26, ry + 190, 260, "Category", "Whole Spices (Bulk) ▾");
      boxField(ctx, rx + 306, ry + 190, 260, "Unit (Preferred First!)", "Sack / Gunny Bag ▾", true);
      ctx.fillStyle = "#0f766e";
      ctx.font = `700 12.5px ${FONT}`;
      ctx.fillText("☑ Show in QR Catalog     ☐ Allow loose weight (kg / g)", rx + 26, ry + 286);
      rr(ctx, rx + 26, ry + 314, 260, 48, 14);
      ctx.fillStyle = "#0f766e";
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = `800 14px ${FONT}`;
      ctx.fillText("Save & Add Next Item", rx + 82, ry + 344);
      rr(ctx, rx + 306, ry + 314, 260, 48, 14);
      ctx.fillStyle = "#0f172a";
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = `800 14px ${FONT}`;
      ctx.fillText("Save Product", rx + 390, ry + 344);
      ctx.fillStyle = "#64748b";
      ctx.font = `600 11.5px ${FONT}`;
      ctx.fillText("After save: quick buttons jump straight to Stock In → or Billing →", rx + 26, ry + 394);
      tap(ctx, rx + 150, ry + 338, lt, "#5eead4");
      break;
    }

    case "products_barcode": {
      card(ctx, rx, ry, cw, chH, "#fff", "#e2e8f0", 26);
      ctx.fillStyle = "#0f172a";
      ctx.font = `800 20px ${FONT}`;
      ctx.fillText("Barcode Scan & Profit Preview", rx + 26, ry + 38);
      boxField(ctx, rx + 26, ry + 64, 384, "Barcode", "8901491101837", true);
      pill(ctx, rx + 424, ry + 70, "📷 SCAN", "#0f766e", "#fff", 24, 13);
      boxField(ctx, rx + 26, ry + 140, 170, "Buy Price (Cost)", "₹4,200");
      boxField(ctx, rx + 211, ry + 140, 170, "Sell Price", "₹4,850");
      boxField(ctx, rx + 396, ry + 140, 170, "GST %", "5%");
      rr(ctx, rx + 26, ry + 224, cw - 52, 120, 18);
      ctx.fillStyle = "#ecfdf5";
      ctx.fill();
      ctx.strokeStyle = "#10b981";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = "#065f46";
      ctx.font = `800 13px ${FONT}`;
      ctx.fillText("✨ EST. PROFIT / SACK (AUTOMATIC)", rx + 48, ry + 258);
      ctx.font = `900 30px ${FONT}`;
      ctx.fillText("+₹419.00", rx + 48, ry + 306);
      ctx.font = `700 15px ${FONT}`;
      ctx.fillText("GST: ₹231   ·   Margin: 8.6%", rx + 300, ry + 302);
      ctx.fillStyle = "#64748b";
      ctx.font = `600 12px ${FONT}`;
      ctx.fillText("Works with phone camera OR USB/Bluetooth barcode scanner!", rx + 26, ry + 384);
      tap(ctx, rx + 478, ry + 88, lt, "#10b981");
      break;
    }

    case "stock_in_batches": {
      card(ctx, rx, ry, cw, chH, "#fff", "#e2e8f0", 26);
      ctx.fillStyle = "#0f172a";
      ctx.font = `800 20px ${FONT}`;
      ctx.fillText("Stock In / Out · Multi-Price Batches", rx + 26, ry + 38);
      pill(ctx, rx + 412, ry + 16, "+ Stock In", "#0f766e", "#fff", 20, 12);
      [
        ["Batch #A1 · Old Rate", "Buy ₹680  →  Sell ₹820", "12 kg left · Exp Feb 2027", "#f59e0b", "#fffbeb", "SELLS 1st"],
        ["Batch #A2 · New Rate", "Buy ₹740  →  Sell ₹890", "25 kg left · Exp Aug 2027", "#0d9488", "#f0fdfa", "SELLS 2nd"],
      ].forEach(([t, p, m, bd, bg, tag], i) => {
        const by = ry + 78 + i * 116;
        rr(ctx, rx + 26, by, cw - 52, 98, 18);
        ctx.fillStyle = bg;
        ctx.fill();
        ctx.strokeStyle = bd;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = "#0f172a";
        ctx.font = `800 16px ${FONT}`;
        ctx.fillText(t, rx + 46, by + 34);
        ctx.fillStyle = "#065f46";
        ctx.font = `800 16px ${FONT}`;
        ctx.fillText(p, rx + 46, by + 68);
        ctx.fillStyle = "#475569";
        ctx.font = `600 12px ${FONT}`;
        ctx.fillText(m, rx + 322, by + 34);
        pill(ctx, rx + 402, by + 50, tag, bd, "#fff", 14, 11);
      });
      rr(ctx, rx + 26, ry + 324, cw - 52, 74, 16);
      ctx.fillStyle = "#0f172a";
      ctx.fill();
      ctx.fillStyle = "#5eead4";
      ctx.font = `800 13.5px ${FONT}`;
      ctx.fillText("✓ Same product, different buying prices — ZERO confusion!", rx + 46, ry + 356);
      ctx.fillStyle = "#cbd5e1";
      ctx.font = `600 12px ${FONT}`;
      ctx.fillText("FIFO automatically finishes the older batch before newer lot.", rx + 46, ry + 380);
      break;
    }

    case "stock_tabs_out": {
      card(ctx, rx, ry, cw, chH, "#fff", "#e2e8f0", 26);
      ctx.fillStyle = "#0f172a";
      ctx.font = `800 20px ${FONT}`;
      ctx.fillText("Stock In / Out · 3 Tabs", rx + 26, ry + 38);
      pill(ctx, rx + 26, ry + 58, "History", "#0f766e", "#fff", 22, 12);
      pill(ctx, rx + 136, ry + 58, "Expiry", "#f1f5f9", "#334155", 22, 12);
      pill(ctx, rx + 236, ry + 58, "Movements", "#f1f5f9", "#334155", 22, 12);
      pill(ctx, rx + 394, ry + 58, "− Outgoing", "#ea580c", "#fff", 18, 12);

      [
        ["Milk Powder 1 kg", "EXP IN 4 DAYS", "Sell first warning", "#b45309", "#fffbeb"],
        ["Sugar 1 kg", "−2 kg OUT", "Damaged packet", "#dc2626", "#fef2f2"],
        ["Rice 5 kg", "+20 bags IN", "Added by owner", "#059669", "#ecfdf5"],
        ["Toor Dal 1 kg", "−3 kg SALE", "BILL-00142 · 11:40 AM", "#0284c7", "#f0f9ff"],
      ].forEach(([nm, b, note, col, bg], i) => {
        const yy = ry + 114 + i * 70;
        rr(ctx, rx + 26, yy, cw - 52, 58, 14);
        ctx.fillStyle = bg;
        ctx.fill();
        ctx.fillStyle = "#0f172a";
        ctx.font = `800 14px ${FONT}`;
        ctx.fillText(nm, rx + 44, yy + 25);
        ctx.fillStyle = "#475569";
        ctx.font = `600 11.5px ${FONT}`;
        ctx.fillText(note, rx + 44, yy + 45);
        pill(ctx, rx + 382, yy + 16, b, col, "#fff", 14, 11);
      });
      break;
    }

    case "billing_cart": {
      card(ctx, rx, ry, cw, chH, "#fff", "#e2e8f0", 26);
      ctx.fillStyle = "#0f172a";
      ctx.font = `800 20px ${FONT}`;
      ctx.fillText("Billing Counter", rx + 26, ry + 38);
      pill(ctx, rx + 412, ry + 16, "OFFLINE OK", "#dcfce7", "#166534", 12, 11);
      boxField(ctx, rx + 26, ry + 58, cw - 52, "Search or Scan Barcode", "🔍  Type item name or scan…");
      [
        ["Sugar (Loose)", "Give ₹50 → 1.11 kg", "₹50.00"],
        ["Sunflower Oil 1 L", "−   2   +", "₹310.00"],
        ["Basmati Rice 5 kg", "−   1   +", "₹520.00"],
      ].forEach(([nm, q, p], i) => {
        const yy = ry + 132 + i * 62;
        rr(ctx, rx + 26, yy, cw - 52, 52, 14);
        ctx.fillStyle = i === 0 ? "#fffbeb" : "#f8fafc";
        ctx.fill();
        ctx.strokeStyle = i === 0 ? "#f59e0b" : "#e2e8f0";
        ctx.stroke();
        ctx.fillStyle = "#0f172a";
        ctx.font = `700 14px ${FONT}`;
        ctx.fillText(nm, rx + 44, yy + 31);
        ctx.fillStyle = i === 0 ? "#b45309" : "#334155";
        ctx.font = `700 13px ${FONT}`;
        ctx.fillText(q, rx + 240, yy + 31);
        ctx.fillStyle = "#0f172a";
        ctx.font = `900 15px ${FONT}`;
        ctx.fillText(p, rx + 474, yy + 31);
      });
      rr(ctx, rx + 26, ry + 332, cw - 52, 72, 16);
      ctx.fillStyle = "#0f172a";
      ctx.fill();
      ctx.fillStyle = "#5eead4";
      ctx.font = `700 11.5px ${FONT}`;
      ctx.fillText("GRAND TOTAL (GST included)", rx + 44, ry + 358);
      ctx.fillStyle = "#fff";
      ctx.font = `900 26px ${FONT}`;
      ctx.fillText("₹880.00", rx + 44, ry + 390);
      pill(ctx, rx + 378, ry + 350, "Next: Payment →", "#14b8a6", "#042f2e", 16, 12.5);
      break;
    }

    case "billing_pay_history": {
      card(ctx, rx, ry, cw, chH, "#fff", "#e2e8f0", 26);
      ctx.fillStyle = "#0f172a";
      ctx.font = `800 20px ${FONT}`;
      ctx.fillText("Payment & Bill History", rx + 26, ry + 38);
      ["CASH", "UPI", "UDHAAR", "SPLIT"].forEach((m, i) => {
        const mx = rx + 26 + i * 138;
        rr(ctx, mx, ry + 64, 126, 46, 13);
        ctx.fillStyle = i === 3 ? "#0f766e" : "#f1f5f9";
        ctx.fill();
        ctx.fillStyle = i === 3 ? "#fff" : "#334155";
        ctx.font = `800 13.5px ${FONT}`;
        ctx.fillText(m, mx + 36, ry + 93);
      });
      rr(ctx, rx + 26, ry + 128, cw - 52, 62, 14);
      ctx.fillStyle = "#f0fdfa";
      ctx.fill();
      ctx.strokeStyle = "#0d9488";
      ctx.stroke();
      ctx.fillStyle = "#0f766e";
      ctx.font = `800 13.5px ${FONT}`;
      ctx.fillText("Paid now: ₹500   ·   Added to Udhaar: ₹380", rx + 44, ry + 154);
      ctx.font = `600 12px ${FONT}`;
      ctx.fillText("Link Customer (Optional even for Cash / UPI!)", rx + 44, ry + 176);

      rr(ctx, rx + 26, ry + 208, cw - 52, 136, 16);
      ctx.fillStyle = "#f8fafc";
      ctx.fill();
      ctx.fillStyle = "#0f172a";
      ctx.font = `800 13.5px ${FONT}`;
      ctx.fillText("Bill History (/billing/history)", rx + 44, ry + 236);
      [
        ["BILL-00142 · Ramesh", "₹880 · SPLIT", "Print"],
        ["BILL-00141 · Walk-in", "₹240 · CASH", "Print"],
        ["BILL-00140 · Kavitha", "₹1,120 · UPI", "Print"],
      ].forEach(([a, b, c], i) => {
        const yy = ry + 268 + i * 28;
        ctx.fillStyle = "#334155";
        ctx.font = `600 13px ${FONT}`;
        ctx.fillText(a, rx + 44, yy);
        ctx.fillText(b, rx + 306, yy);
        ctx.fillStyle = "#0f766e";
        ctx.font = `800 12px ${FONT}`;
        ctx.fillText(c, rx + 480, yy);
      });
      rr(ctx, rx + 26, ry + 360, cw - 52, 46, 14);
      ctx.fillStyle = "#0f766e";
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = `800 15px ${FONT}`;
      ctx.fillText("Complete Bill & Print Receipt", rx + 186, ry + 389);
      tap(ctx, rx + 408, ry + 383, lt, "#5eead4");
      break;
    }

    case "qr_poster": {
      card(ctx, rx + 96, ry - 4, 400, 430, "#fff", "#0f766e", 26);
      rr(ctx, rx + 116, ry + 14, 360, 52, 14);
      ctx.fillStyle = "#0f766e";
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = `800 19px ${FONT}`;
      ctx.fillText("Scan to Order Online!", rx + 194, ry + 46);
      drawQr(ctx, rx + 201, ry + 84, 190);
      ctx.fillStyle = "#0f172a";
      ctx.font = `800 20px ${FONT}`;
      ctx.fillText("Sri Lakshmi Spices", rx + 206, ry + 310);
      ctx.fillStyle = "#0f766e";
      ctx.font = `700 13px ${FONT}`;
      ctx.fillText("kiranamitra-omega.vercel.app/s/sri-lakshmi", rx + 154, ry + 336);
      ctx.fillStyle = "#64748b";
      ctx.font = `600 12px ${FONT}`;
      ctx.fillText("Customers scan with normal camera — no app!", rx + 160, ry + 362);
      pill(ctx, rx + 202, ry + 378, "PRINT A4 / SHARE LINK", "#ecfdf5", "#047857", 16, 11);
      break;
    }

    case "customer_scan": {
      phone(ctx, rx + 132, ry, 328, chH, "Sri Lakshmi Spices", "#8b5cf6");
      const px = rx + 150;
      const py = ry + 82;
      pill(ctx, px, py, "● Live Stock & GST", "#ecfdf5", "#047857", 10, 10);
      (
        [
          ["Basmati Rice 5 kg", "₹520 + GST", true],
          ["Almonds 1 kg", "₹820 + GST", true],
          ["Turmeric 500 g", "₹110 + GST", false],
        ] as const
      ).forEach(([nm, pr, added], i) => {
        const yy = py + 34 + i * 72;
        rr(ctx, px, yy, 292, 60, 14);
        ctx.fillStyle = "#fff";
        ctx.fill();
        ctx.strokeStyle = "#e2e8f0";
        ctx.stroke();
        ctx.fillStyle = "#0f172a";
        ctx.font = `800 13.5px ${FONT}`;
        ctx.fillText(nm, px + 14, yy + 25);
        ctx.fillStyle = "#64748b";
        ctx.font = `600 11.5px ${FONT}`;
        ctx.fillText(pr, px + 14, yy + 45);
        pill(ctx, px + 210, yy + 15, added ? "− 1 +" : "+ Add", added ? "#7c3aed" : "#f1f5f9", added ? "#fff" : "#0f172a", 12, 11.5);
      });
      rr(ctx, px, py + 266, 292, 48, 14);
      ctx.fillStyle = "#7c3aed";
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = `800 14px ${FONT}`;
      ctx.fillText("View Cart (2) · ₹1,340 →", px + 56, py + 295);
      tap(ctx, px + 230, py + 290, lt, "#c4b5fd");
      break;
    }

    case "customer_pay": {
      phone(ctx, rx + 132, ry, 328, chH, "Checkout", "#a855f7");
      const px = rx + 150;
      const py = ry + 84;
      (
        [
          ["1. Pay Now · UPI", "Upload screenshot proof", true],
          ["2. Cash in Shop", "Pay at pickup counter", false],
          ["3. Pay Later · Ledger", "Adds to balance", false],
        ] as const
      ).forEach(([t, s, act], i) => {
        const yy = py + i * 66;
        rr(ctx, px, yy, 292, 54, 13);
        ctx.fillStyle = act ? "#faf5ff" : "#fff";
        ctx.fill();
        ctx.strokeStyle = act ? "#a855f7" : "#e2e8f0";
        ctx.lineWidth = act ? 2 : 1;
        ctx.stroke();
        ctx.fillStyle = "#0f172a";
        ctx.font = `800 13px ${FONT}`;
        ctx.fillText(t, px + 14, yy + 24);
        ctx.fillStyle = "#64748b";
        ctx.font = `600 11px ${FONT}`;
        ctx.fillText(s, px + 14, yy + 42);
      });
      rr(ctx, px, py + 206, 292, 42, 12);
      ctx.fillStyle = "#eff6ff";
      ctx.fill();
      ctx.strokeStyle = "#60a5fa";
      ctx.stroke();
      ctx.fillStyle = "#1d4ed8";
      ctx.font = `700 11.5px ${FONT}`;
      ctx.fillText("📷 Upload UPI Screenshot (Private)", px + 28, py + 232);
      rr(ctx, px, py + 264, 292, 48, 14);
      ctx.fillStyle = "#0f766e";
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = `800 14.5px ${FONT}`;
      ctx.fillText("Place Order Now", px + 86, py + 293);
      tap(ctx, px + 150, py + 288, lt, "#d8b4fe");
      break;
    }

    case "customer_portal": {
      phone(ctx, rx + 132, ry, 328, chH, "My Account", "#ec4899");
      const px = rx + 150;
      const py = ry + 82;
      rr(ctx, px, py, 292, 90, 18);
      ctx.fillStyle = "#0f172a";
      ctx.fill();
      ctx.fillStyle = "#f9a8d4";
      ctx.font = `800 11px ${FONT}`;
      ctx.fillText("@ramesh_9845  ·  AUTO-CREATED", px + 14, py + 26);
      ctx.fillStyle = "#fff";
      ctx.font = `900 24px ${FONT}`;
      ctx.fillText("₹450.00 Due", px + 14, py + 58);
      ctx.fillStyle = "#94a3b8";
      ctx.font = `600 10.5px ${FONT}`;
      ctx.fillText("Online & offline bills saved together", px + 14, py + 76);

      rr(ctx, px, py + 104, 292, 118, 16);
      ctx.fillStyle = "#fff";
      ctx.fill();
      ctx.strokeStyle = "#e2e8f0";
      ctx.stroke();
      ctx.fillStyle = "#0f172a";
      ctx.font = `800 13px ${FONT}`;
      ctx.fillText("ORD-0042 · Live Status", px + 14, py + 130);
      ["Placed", "Accepted", "Ready", "Done"].forEach((st, i) => {
        const sx = px + 34 + i * 74;
        const done = i <= Math.floor((lt % 6) / 1.4);
        ctx.fillStyle = done ? "#10b981" : "#cbd5e1";
        ctx.beginPath();
        ctx.arc(sx, py + 164, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = done ? "#0f172a" : "#94a3b8";
        ctx.font = `700 10px ${FONT}`;
        ctx.fillText(st, sx - 16, py + 192);
      });

      rr(ctx, px, py + 236, 292, 72, 14);
      ctx.fillStyle = "#fdf2f8";
      ctx.fill();
      ctx.fillStyle = "#9d174d";
      ctx.font = `800 12px ${FONT}`;
      ctx.fillText("🔒 Buy Price & Profit NEVER Shown", px + 14, py + 264);
      ctx.fillStyle = "#475569";
      ctx.font = `600 11px ${FONT}`;
      ctx.fillText("Only items, GST, Prev & New balance.", px + 14, py + 286);
      break;
    }

    case "owner_qr_orders": {
      card(ctx, rx, ry, cw, chH, "#fff", "#e2e8f0", 26);
      ctx.fillStyle = "#0f172a";
      ctx.font = `800 20px ${FONT}`;
      ctx.fillText("Orders Desk · Incoming QR", rx + 26, ry + 38);
      pill(ctx, rx + 422, ry + 16, "🔔 1 NEW", "#fef3c7", "#92400e", 14, 11);
      rr(ctx, rx + 26, ry + 70, cw - 52, 238, 18);
      ctx.fillStyle = "#f0f9ff";
      ctx.fill();
      ctx.strokeStyle = "#0284c7";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = "#0f172a";
      ctx.font = `800 17px ${FONT}`;
      ctx.fillText("ORD-0042 · Ramesh (@ramesh_9845)", rx + 46, ry + 106);
      ctx.fillStyle = "#0369a1";
      ctx.font = `700 14px ${FONT}`;
      ctx.fillText("UPI · PROOF SENT · ₹630.00", rx + 46, ry + 134);
      rr(ctx, rx + 46, ry + 154, 248, 126, 14);
      ctx.fillStyle = "#e0f2fe";
      ctx.fill();
      ctx.fillStyle = "#0369a1";
      ctx.font = `800 13px ${FONT}`;
      ctx.fillText("📷 Private UPI Screenshot", rx + 76, ry + 206);
      ctx.font = `600 11.5px ${FONT}`;
      ctx.fillText("Verify in bank app first!", rx + 92, ry + 230);
      pill(ctx, rx + 322, ry + 174, "✓ Confirm Mark Paid", "#059669", "#fff", 18, 13);
      pill(ctx, rx + 322, ry + 226, "Accept → Ready", "#0284c7", "#fff", 28, 13);
      ctx.fillStyle = "#475569";
      ctx.font = `700 13px ${FONT}`;
      ctx.fillText("Customer sees every status update live on their phone!", rx + 26, ry + 362);
      tap(ctx, rx + 412, ry + 190, lt, "#38bdf8");
      break;
    }

    case "owner_phone_orders": {
      card(ctx, rx, ry, cw, chH, "#fff", "#e2e8f0", 26);
      ctx.fillStyle = "#0f172a";
      ctx.font = `800 20px ${FONT}`;
      ctx.fillText("+ New Phone / Walk-in Order", rx + 26, ry + 38);
      pill(ctx, rx + 26, ry + 60, "📞 Phone Call Order", "#0f766e", "#fff", 20, 12.5);
      pill(ctx, rx + 226, ry + 60, "🏪 Walk-in Shop Order", "#f1f5f9", "#334155", 20, 12.5);
      boxField(ctx, rx + 26, ry + 114, cw - 52, "Customer Name & Mobile", "Kavitha · 9845099887  (auto @kavitha_9887)", true);
      boxField(ctx, rx + 26, ry + 182, cw - 52, "Items Added", "Toor Dal 2 kg · Sunflower Oil 1 L · Chilli 500 g");
      boxField(ctx, rx + 26, ry + 250, cw - 52, "Payment Method", "Cash  /  UPI  /  Pay Later (Udhaar)");
      rr(ctx, rx + 26, ry + 332, cw - 52, 52, 14);
      ctx.fillStyle = "#0f766e";
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = `800 15px ${FONT}`;
      ctx.fillText("Create Order · Deduct Stock & Add to Portal", rx + 132, ry + 364);
      tap(ctx, rx + 472, ry + 358, lt, "#5eead4");
      break;
    }

    case "dual_bills": {
      card(ctx, rx, ry + 10, 282, 404, "#fff", "#0d9488", 22);
      pill(ctx, rx + 18, ry + 30, "1. CUSTOMER BILL", "#0f766e", "#fff", 12, 11);
      ctx.fillStyle = "#0f172a";
      ctx.font = `800 17px ${FONT}`;
      ctx.fillText("BILL-00142 · Ramesh", rx + 18, ry + 86);
      ctx.fillStyle = "#475569";
      ctx.font = `600 13px ${FONT}`;
      ctx.fillText("This Bill + GST:   ₹630.00", rx + 18, ry + 136);
      ctx.fillText("Previous Balance:  ₹450.00", rx + 18, ry + 168);
      ctx.fillStyle = "#0f766e";
      ctx.font = `900 17px ${FONT}`;
      ctx.fillText("New Balance:     ₹1,080.00", rx + 18, ry + 210);
      rr(ctx, rx + 18, ry + 244, 246, 72, 14);
      ctx.fillStyle = "#f0fdfa";
      ctx.fill();
      ctx.fillStyle = "#115e59";
      ctx.font = `700 12px ${FONT}`;
      ctx.fillText("✓ Zero cost/profit shown", rx + 32, ry + 274);
      ctx.fillText("✓ WhatsApp Share / Print", rx + 32, ry + 296);

      card(ctx, rx + 308, ry + 10, 282, 404, "#0f172a", "#f59e0b", 22);
      pill(ctx, rx + 326, ry + 30, "2. OWNER PROFIT BILL", "#f59e0b", "#0f172a", 12, 11);
      ctx.fillStyle = "#fff";
      ctx.font = `800 17px ${FONT}`;
      ctx.fillText("Private Profit Sheet", rx + 326, ry + 86);
      ctx.fillStyle = "#cbd5e1";
      ctx.font = `600 13px ${FONT}`;
      ctx.fillText("Net Revenue:       ₹600.00", rx + 326, ry + 136);
      ctx.fillText("Cost Price Total:  ₹465.00", rx + 326, ry + 168);
      ctx.fillStyle = "#34d399";
      ctx.font = `900 24px ${FONT}`;
      ctx.fillText("+₹135.00 Profit", rx + 326, ry + 218);
      rr(ctx, rx + 326, ry + 244, 246, 72, 14);
      ctx.fillStyle = "rgba(16,185,129,0.18)";
      ctx.fill();
      ctx.fillStyle = "#6ee7b7";
      ctx.font = `700 12px ${FONT}`;
      ctx.fillText("Margin: 22.5% · Saved!", rx + 340, ry + 274);
      ctx.fillText("Never visible to customer", rx + 340, ry + 296);
      break;
    }

    case "udhaar_360": {
      card(ctx, rx, ry, cw, chH, "#042f2e", "rgba(94,234,212,0.38)", 26);
      ctx.fillStyle = "#5eead4";
      ctx.font = `800 11.5px ${FONT}`;
      ctx.fillText("TOTAL PRESENT BALANCE DUE (ALL CUSTOMERS)", rx + 26, ry + 36);
      ctx.fillStyle = "#fff";
      ctx.font = `900 38px ${FONT}`;
      ctx.fillText("₹18,450.00", rx + 26, ry + 84);
      pill(ctx, rx + 422, ry + 42, "LIVE SYNC ●", "#10b981", "#fff", 14, 11);
      [
        ["Ramesh (@ramesh_9845)", "12 bills · 4 payments", "₹1,080 DUE", "#fda4af"],
        ["Kavitha (@kavitha_9887)", "Paid ₹500 UPI · 2m ago", "₹0 SETTLED", "#6ee7b7"],
        ["Mahesh (@mahesh_7782)", "Phone order · Updated", "₹2,400 DUE", "#fda4af"],
      ].forEach(([nm, sub, bal, col], i) => {
        const by = ry + 114 + i * 64;
        rr(ctx, rx + 26, by, cw - 52, 54, 14);
        ctx.fillStyle = "rgba(255,255,255,0.09)";
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.font = `700 14px ${FONT}`;
        ctx.fillText(nm, rx + 44, by + 24);
        ctx.fillStyle = "#99f6e4";
        ctx.font = `600 11px ${FONT}`;
        ctx.fillText(sub, rx + 44, by + 42);
        ctx.fillStyle = col;
        ctx.font = `800 14px ${FONT}`;
        ctx.fillText(bal, rx + 444, by + 32);
      });
      rr(ctx, rx + 26, ry + 318, cw - 52, 82, 16);
      ctx.fillStyle = "rgba(255,255,255,0.1)";
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = `800 12.5px ${FONT}`;
      ctx.fillText("Tap customer → 4 Tabs: All History · Pay & Ledger · Bills · Orders", rx + 44, ry + 346);
      pill(ctx, rx + 44, ry + 360, "Record Paid", "#14b8a6", "#042f2e", 14, 11);
      pill(ctx, rx + 178, ry + 360, "WhatsApp Reminder", "#10b981", "#fff", 14, 11);
      pill(ctx, rx + 362, ry + 360, "Share Portal", "#7c3aed", "#fff", 14, 11);
      break;
    }

    case "reports_settings": {
      card(ctx, rx, ry, cw, chH, "#0f172a", "rgba(192,132,252,0.45)", 26);
      ctx.fillStyle = "#5eead4";
      ctx.font = `800 13px ${FONT}`;
      ctx.fillText("REPORTS · SETTINGS · STAFF · 10 3D THEMES", rx + 26, ry + 36);
      rr(ctx, rx + 26, ry + 54, cw - 52, 92, 16);
      ctx.fillStyle = "rgba(20,184,166,0.16)";
      ctx.fill();
      ctx.fillStyle = "#e2e8f0";
      ctx.font = `700 12.5px ${FONT}`;
      ctx.fillText("Today · 1 Month · 1 Year · Custom Dates   |   Export CSV", rx + 44, ry + 84);
      ctx.fillStyle = "#34d399";
      ctx.font = `900 26px ${FONT}`;
      ctx.fillText("Net Profit: +₹9,600  (per customer & stock log)", rx + 44, ry + 124);

      rr(ctx, rx + 26, ry + 162, cw - 52, 48, 13);
      ctx.fillStyle = "rgba(244,63,94,0.22)";
      ctx.fill();
      ctx.fillStyle = "#fecdd3";
      ctx.font = `800 13px ${FONT}`;
      ctx.fillText("⚠ Loss Alert flags any bill sold below cost price!", rx + 44, ry + 191);

      const sw = [
        ["Liquid Silk", ["#0d9488", "#4f46e5"]],
        ["Aurora 3D", ["#10b981", "#8b5cf6"]],
        ["Cosmic 3D", ["#7c3aed", "#0284c7"]],
        ["Royal Saffron", ["#f97316", "#facc15"]],
      ] as const;
      sw.forEach(([nm, [c1, c2]], i) => {
        const sx = rx + 26 + i * 138;
        const g = ctx.createLinearGradient(sx, ry + 228, sx + 126, ry + 292);
        g.addColorStop(0, c1);
        g.addColorStop(1, c2);
        rr(ctx, sx, ry + 228, 126, 62, 14);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.font = `800 12px ${FONT}`;
        ctx.fillText(nm, sx + 12, ry + 265);
      });

      ctx.fillStyle = "#cbd5e1";
      ctx.font = `700 12.5px ${FONT}`;
      ctx.fillText("✓ Staff accounts  ✓ ₹199/mo (₹6/day ☕)  ✓ IoT alert scale  ✓ Refer", rx + 26, ry + 332);
      rr(ctx, rx + 26, ry + 350, cw - 52, 54, 15);
      ctx.fillStyle = "#0f766e";
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = `800 15px ${FONT}`;
      ctx.fillText("kiranamitra-omega.vercel.app/login?mode=signup", rx + 102, ry + 383);
      break;
    }
  }

  ctx.restore();
}

function renderFrame(
  ctx: CanvasRenderingContext2D,
  idx: number,
  lt: number,
  gt: number,
  overall: number,
  lang: DemoLang
) {
  const ch = DEMO_CHAPTERS[idx];

  // Clean dark studio canvas
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#020617");
  bg.addColorStop(0.55, "#081b28");
  bg.addColorStop(1, "#0f172a");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const g1 = ctx.createRadialGradient(
    W * (0.2 + Math.sin(gt * 0.25) * 0.06),
    H * 0.25,
    20,
    W * 0.22,
    H * 0.28,
    460
  );
  g1.addColorStop(0, ch.accentSoft);
  g1.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  // Header bar (y = 0..64)
  ctx.fillStyle = "#5eead4";
  ctx.font = `800 18px ${FONT}`;
  ctx.fillText("KIRANAMITRA", 44, 42);
  ctx.fillStyle = "#94a3b8";
  ctx.font = `600 13px ${FONT}`;
  ctx.fillText(
    lang === "kn"
      ? "APK ಡೌನ್‌ಲೋಡ್‌ನಿಂದ ಪೂರ್ಣ ಬಳಕೆಯವರೆಗೆ"
      : lang === "both"
      ? "From APK Download to Full Use (EN + ಕನ್ನಡ)"
      : "Complete Training: From APK Download to Full Use",
    190,
    41
  );
  const audBg =
    ch.audience === "CUSTOMER" ? "#ec4899" : ch.audience === "OWNER" ? "#0d9488" : "#8b5cf6";
  pill(ctx, W - 246, 20, `STEP ${ch.number}/${DEMO_CHAPTERS.length} · ${ch.audience}`, audBg, "#fff", 14, 11.5);

  // Left Copy Column (x = 44..604, y = 88..520)
  const enter = easeOut(lt / 0.45);
  ctx.save();
  ctx.globalAlpha = enter;
  const tx = 44;
  let cy = 92 + (1 - enter) * 14;

  const whereText = lang === "kn" ? `👉 ${ch.whereToTapKn}` : `👉 ${ch.whereToTapEn}`;
  pill(ctx, tx, cy, whereText.slice(0, 52), "rgba(255,255,255,0.12)", "#fde68a", 12, 11);
  cy += 52;

  if (lang === "en") {
    ctx.fillStyle = "#fff";
    ctx.font = `900 34px ${FONT}`;
    cy = wrapText(ctx, ch.titleEn, tx, cy + 8, 560, 41, 2);
  } else if (lang === "kn") {
    ctx.fillStyle = "#fff";
    ctx.font = `900 28px ${FONT}`;
    cy = wrapText(ctx, ch.titleKn, tx, cy + 8, 560, 38, 2);
  } else {
    ctx.fillStyle = "#fff";
    ctx.font = `900 27px ${FONT}`;
    cy = wrapText(ctx, ch.titleEn, tx, cy + 6, 560, 33, 2);
    ctx.fillStyle = "#fde68a";
    ctx.font = `800 21px ${FONT}`;
    cy = wrapText(ctx, ch.titleKn, tx, cy + 4, 560, 29, 2);
  }

  // Clean numbered action steps
  const steps = lang === "kn" ? ch.stepsKn : ch.stepsEn;
  let sy = Math.max(cy + 26, 268);
  steps.forEach((st, i) => {
    const se = easeOut((lt - 0.12 - i * 0.12) / 0.35);
    ctx.save();
    ctx.globalAlpha = enter * se;
    rr(ctx, tx, sy, 558, 54, 14);
    ctx.fillStyle = "rgba(255,255,255,0.07)";
    ctx.fill();
    ctx.strokeStyle = `${ch.accent}66`;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = "#f1f5f9";
    ctx.font = `700 ${lang === "kn" ? 15.5 : 16.5}px ${FONT}`;
    ctx.fillText(st, tx + 18, sy + 33);
    ctx.restore();
    sy += 68;
  });
  ctx.restore();

  // Right Scene Mockup (x = 636..1228, y = 88..516)
  drawScene(ctx, ch, lt, gt);

  // Spacious Subtitle Panel (y = 540..696, height = 156px — ZERO overlap!)
  rr(ctx, 38, 540, W - 76, 156, 20);
  ctx.fillStyle = "rgba(2,6,23,0.9)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.16)";
  ctx.lineWidth = 1.2;
  ctx.stroke();

  if (lang === "en") {
    ctx.fillStyle = "#f8fafc";
    ctx.font = `600 18px ${FONT}`;
    wrapText(ctx, ch.narrationEn, 62, 584, W - 124, 28, 4);
  } else if (lang === "kn") {
    ctx.fillStyle = "#fef08a";
    ctx.font = `600 17.5px ${FONT}`;
    wrapText(ctx, ch.narrationKn, 62, 584, W - 124, 29, 4);
  } else {
    ctx.fillStyle = "#f8fafc";
    ctx.font = `600 14.5px ${FONT}`;
    const y2 = wrapText(ctx, `EN: ${ch.narrationEn}`, 60, 568, W - 120, 20, 3);
    ctx.fillStyle = "#fde68a";
    ctx.font = `600 14px ${FONT}`;
    wrapText(ctx, `ಕನ್ನಡ: ${ch.narrationKn}`, 60, Math.max(y2 + 6, 628), W - 120, 21, 3);
  }

  // Progress bar
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.fillRect(0, H - 9, W, 9);
  const pg = ctx.createLinearGradient(0, 0, W, 0);
  pg.addColorStop(0, "#14b8a6");
  pg.addColorStop(0.5, "#38bdf8");
  pg.addColorStop(1, "#a855f7");
  ctx.fillStyle = pg;
  ctx.fillRect(0, H - 9, W * overall, 9);
}

export function DemoVideoStudio() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [lang, setLang] = useState<DemoLang>("both");
  const [chapterIdx, setChapterIdx] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<1 | 1.25 | 1.5>(1);
  const [voiceOn, setVoiceOn] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const [localTime, setLocalTime] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [exportPct, setExportPct] = useState(0);
  const [exportMsg, setExportMsg] = useState<string | null>(null);

  const chapterIdxRef = useRef(0);
  const localTimeRef = useRef(0);
  const playingRef = useRef(true);
  const speedRef = useRef(1);
  const langRef = useRef<DemoLang>("both");
  const exportingRef = useRef(false);
  const globalTRef = useRef(0);

  chapterIdxRef.current = chapterIdx;
  playingRef.current = playing;
  speedRef.current = speed;
  langRef.current = lang;
  exportingRef.current = exporting;

  const speakChapter = useCallback((idx: number, selectedLang: DemoLang) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    setVoiceNote(null);
    const ch = DEMO_CHAPTERS[idx];
    const voices = window.speechSynthesis.getVoices();
    const knVoice = voices.find((v) => v.lang.toLowerCase().startsWith("kn"));
    const enVoice =
      voices.find((v) => v.lang.toLowerCase() === "en-in") ||
      voices.find((v) => v.lang.toLowerCase().startsWith("en"));

    if (selectedLang === "en" || selectedLang === "both") {
      const u = new SpeechSynthesisUtterance(`${ch.titleEn}. ${ch.narrationEn}`);
      u.lang = "en-IN";
      if (enVoice) u.voice = enVoice;
      u.rate = Math.min(1.25, speedRef.current * 0.92);
      window.speechSynthesis.speak(u);
    }
    if (selectedLang === "kn" || selectedLang === "both") {
      if (!knVoice) {
        setVoiceNote(
          "No Kannada voice installed on this device yet — crisp yellow Kannada subtitles are displayed inside the video (Chrome Android with Google Speech Kannada pack speaks Kannada aloud)."
        );
      } else {
        const u = new SpeechSynthesisUtterance(`${ch.titleKn}. ${ch.narrationKn}`);
        u.lang = "kn-IN";
        u.voice = knVoice;
        u.rate = Math.min(1.15, speedRef.current * 0.9);
        window.speechSynthesis.speak(u);
      }
    }
  }, []);

  useEffect(() => {
    if (voiceOn && playing && !exporting) {
      speakChapter(chapterIdx, lang);
    } else if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [chapterIdx, lang, voiceOn, playing, exporting, speakChapter]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let last = performance.now();
    let uiTick = 0;

    function tick(now: number) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      globalTRef.current += dt;

      if (playingRef.current && !exportingRef.current) {
        localTimeRef.current += dt * speedRef.current;
        const ch = DEMO_CHAPTERS[chapterIdxRef.current];
        if (localTimeRef.current >= ch.durationSec) {
          localTimeRef.current = 0;
          const next = (chapterIdxRef.current + 1) % DEMO_CHAPTERS.length;
          chapterIdxRef.current = next;
          setChapterIdx(next);
        }
      }

      const before = DEMO_CHAPTERS.slice(0, chapterIdxRef.current).reduce(
        (s, c) => s + c.durationSec,
        0
      );
      const overall = Math.min(1, (before + localTimeRef.current) / TOTAL_DEMO_SECONDS);

      renderFrame(
        ctx!,
        chapterIdxRef.current,
        localTimeRef.current,
        globalTRef.current,
        overall,
        langRef.current
      );

      uiTick += dt;
      if (uiTick > 0.25) {
        uiTick = 0;
        setLocalTime(localTimeRef.current);
      }

      rafId = requestAnimationFrame(tick);
    }

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  function jumpTo(idx: number) {
    const safe = (idx + DEMO_CHAPTERS.length) % DEMO_CHAPTERS.length;
    chapterIdxRef.current = safe;
    localTimeRef.current = 0;
    setChapterIdx(safe);
    setLocalTime(0);
  }

  function handleFullscreen() {
    const el = containerRef.current;
    if (!el) return;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else el.requestFullscreen?.().catch(() => {});
  }

  async function handleDownloadVideo() {
    const canvas = canvasRef.current;
    if (!canvas || exporting) return;
    if (typeof MediaRecorder === "undefined" || !("captureStream" in canvas)) {
      setExportMsg("Please open this page in Chrome or Edge to download the HD video file.");
      return;
    }

    setExportMsg(null);
    setExporting(true);
    setPlaying(false);
    setExportPct(0);
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }

    const suffix = lang === "kn" ? "KN" : lang === "en" ? "EN" : "EN-KN";
    const fileName = `KiranaMitra-Full-Guide-${suffix}.webm`;

    try {
      const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
        ? "video/webm;codecs=vp9"
        : "video/webm";
      const stream = canvas.captureStream(24);
      const recorder = new MediaRecorder(stream, {
        mimeType: mime,
        videoBitsPerSecond: 3_000_000,
      });
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      const donePromise = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: "video/webm" }));
      });

      const ctx = canvas.getContext("2d")!;
      recorder.start();

      // Comfortable 7 seconds per chapter (~2m 34s complete 22-step HD video)
      const perChSec = 7;
      const fps = 15;
      const totalFrames = DEMO_CHAPTERS.length * perChSec * fps;
      let frameNo = 0;

      for (let ci = 0; ci < DEMO_CHAPTERS.length; ci++) {
        chapterIdxRef.current = ci;
        setChapterIdx(ci);
        for (let f = 0; f < perChSec * fps; f++) {
          const lt = (f / fps) * (DEMO_CHAPTERS[ci].durationSec / perChSec);
          const overall = frameNo / totalFrames;
          renderFrame(ctx, ci, lt, frameNo / fps, overall, langRef.current);
          frameNo++;
          if (f % 3 === 0) {
            setExportPct(Math.round(overall * 100));
            await new Promise((r) => setTimeout(r, 50));
          }
        }
      }

      recorder.stop();
      const blob = await donePromise;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      setExportPct(100);
      setExportMsg(`Saved ${fileName}! Ready to share on WhatsApp, YouTube, or Instagram.`);
    } catch (err) {
      setExportMsg(err instanceof Error ? err.message : "Could not export video");
    } finally {
      setExporting(false);
      localTimeRef.current = 0;
      setPlaying(true);
    }
  }

  const ch = DEMO_CHAPTERS[chapterIdx];
  const shareUrl = "https://kiranamitra-omega.vercel.app/demo";
  const waShareHref = `https://wa.me/?text=${encodeURIComponent(
    `ಕಿರಾಣಿಮಿತ್ರ ಪೂರ್ಣ ಟ್ರೈನಿಂಗ್ ವಿಡಿಯೋ (APK ಡೌನ್‌ಲೋಡ್‌ನಿಂದ ಪೂರ್ಣ ಬಳಕೆಯವರೆಗೆ · English + ಕನ್ನಡ):\n${shareUrl}`
  )}`;

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <header className="sticky top-0 z-20 border-b border-white/10 bg-slate-950/90 backdrop-blur px-4 py-3 pt-safe">
        <div className="mx-auto flex flex-wrap max-w-6xl items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link
              href="/"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 shrink-0"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-600 shrink-0">
              <Store className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold">
                KiranaMitra Complete Training (22 Steps)
              </p>
              <p className="text-[11px] text-teal-300">
                Starts from APK Download → Install → Account → Every Feature
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 rounded-xl bg-white/10 p-1">
            <Languages className="h-3.5 w-3.5 text-teal-300 ml-1.5 mr-0.5 hidden sm:block" />
            {(
              [
                ["en", "English"],
                ["kn", "ಕನ್ನಡ"],
                ["both", "Both (EN+ಕ)"],
              ] as const
            ).map(([code, label]) => (
              <button
                key={code}
                type="button"
                disabled={exporting}
                onClick={() => setLang(code)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-extrabold transition cursor-pointer ${
                  lang === code ? "bg-teal-600 text-white shadow" : "text-slate-200 hover:bg-white/10"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-5 space-y-5">
        {/* Video Player */}
        <div
          ref={containerRef}
          className="rounded-3xl border border-white/15 bg-slate-900 overflow-hidden shadow-2xl"
        >
          <div className="relative aspect-video w-full bg-slate-950">
            <canvas ref={canvasRef} width={W} height={H} className="h-full w-full block" />
            {exporting && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/75 gap-3 p-6 text-center">
                <Sparkles className="h-8 w-8 text-teal-400 animate-spin" />
                <p className="text-lg font-extrabold">
                  Exporting {lang.toUpperCase()} HD Video… {exportPct}%
                </p>
                <p className="text-xs text-slate-300 max-w-sm">
                  Keep this tab open — rendering all 22 chapters cleanly at 1280×720 HD.
                </p>
                <div className="w-64 h-2.5 rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-teal-400 to-purple-500"
                    style={{ width: `${exportPct}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          <div className="border-t border-white/10 bg-slate-900 p-3.5 sm:px-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => jumpTo(chapterIdx - 1)}
                disabled={exporting}
                className="rounded-xl bg-white/10 p-2 hover:bg-white/20 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setPlaying((v) => !v)}
                disabled={exporting}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-xs font-extrabold hover:bg-teal-500 cursor-pointer min-w-[90px] justify-center"
              >
                {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                {playing ? "Pause" : "Play"}
              </button>
              <button
                type="button"
                onClick={() => jumpTo(chapterIdx + 1)}
                disabled={exporting}
                className="rounded-xl bg-white/10 p-2 hover:bg-white/20 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  jumpTo(0);
                  setPlaying(true);
                }}
                disabled={exporting}
                className="rounded-xl bg-white/10 p-2 hover:bg-white/20 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <span className="ml-1 text-xs font-bold text-slate-300 tabular-nums">
                {ch.number}/{DEMO_CHAPTERS.length} ·{" "}
                {Math.min(ch.durationSec, Math.floor(localTime))}s / {ch.durationSec}s
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setVoiceOn((v) => !v)}
                disabled={exporting}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold cursor-pointer ${
                  voiceOn
                    ? "bg-amber-500 text-slate-950"
                    : "bg-white/10 text-slate-200 hover:bg-white/20"
                }`}
              >
                {voiceOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                {voiceOn ? "Voice ON" : "Voice OFF"}
              </button>
              <button
                type="button"
                onClick={() => setSpeed((s) => (s === 1 ? 1.25 : s === 1.25 ? 1.5 : 1))}
                disabled={exporting}
                className="rounded-xl bg-white/10 px-3 py-2 text-xs font-bold text-slate-200 hover:bg-white/20 cursor-pointer tabular-nums"
              >
                {speed}×
              </button>
              <button
                type="button"
                onClick={handleFullscreen}
                className="rounded-xl bg-white/10 p-2 text-slate-200 hover:bg-white/20 cursor-pointer"
              >
                <Maximize2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleDownloadVideo}
                disabled={exporting}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 px-3.5 py-2 text-xs font-extrabold text-white hover:from-indigo-500 hover:to-purple-500 cursor-pointer disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" />
                {exporting ? `${exportPct}%` : `Download (${lang.toUpperCase()})`}
              </button>
            </div>
          </div>
        </div>

        {voiceNote && (
          <div className="rounded-2xl border border-amber-400/30 bg-amber-950/60 px-4 py-2.5 text-xs font-semibold text-amber-200">
            {voiceNote}
          </div>
        )}
        {exportMsg && (
          <div className="rounded-2xl border border-teal-400/30 bg-teal-950/60 px-4 py-3 text-xs font-bold text-teal-200">
            {exportMsg}
          </div>
        )}

        {/* Share & Direct Kannada MP4 Download CTA */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-emerald-400/25 bg-emerald-950/35 p-4">
          <div>
            <p className="text-sm font-extrabold text-white">
              Direct Download: Full Kannada HD Video (.MP4)
            </p>
            <p className="text-xs text-emerald-200/85">
              9-minute complete step-by-step guide with fluent Kannada voiceover &amp; subtitles (APK download → install → every app button → notifications &amp; password reset). Ready for WhatsApp!
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <a
              href="/demo/kiranamitra-kannada-demo.mp4"
              download="KiranaMitra-Kannada-Complete-Guide.mp4"
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-black text-slate-950 hover:bg-amber-300 shadow-lg"
            >
              <Download className="h-3.5 w-3.5" /> Download Kannada MP4
            </a>
            <a
              href={waShareHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-emerald-500"
            >
              <Share2 className="h-3.5 w-3.5" /> Share on WhatsApp
            </a>
            <Link href="/login?mode=signup">
              <Button size="sm">Start Free Trial</Button>
            </Link>
          </div>
        </div>

        {/* All 22 Step Cards */}
        <section className="space-y-3">
          <h2 className="text-base font-extrabold text-white">
            {lang === "kn"
              ? "ಎಲ್ಲಾ 22 ಹಂತಗಳು — APK ಡೌನ್‌ಲೋಡ್‌ನಿಂದ ಪೂರ್ಣ ಬಳಕೆಯವರೆಗೆ"
              : "All 22 Steps — From APK Download to Every Corner of the App"}
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {DEMO_CHAPTERS.map((c, idx) => {
              const active = idx === chapterIdx;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    jumpTo(idx);
                    setPlaying(true);
                  }}
                  className={`rounded-2xl border p-4 text-left transition cursor-pointer flex flex-col gap-1.5 ${
                    active
                      ? "border-teal-400 bg-teal-950/60 ring-2 ring-teal-500/30"
                      : "border-white/10 bg-white/5 hover:bg-white/10"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black text-teal-300">STEP {c.number}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[9px] font-extrabold ${
                        c.audience === "CUSTOMER"
                          ? "bg-pink-500/25 text-pink-200"
                          : c.audience === "OWNER"
                          ? "bg-teal-500/25 text-teal-200"
                          : "bg-emerald-500/25 text-emerald-200"
                      }`}
                    >
                      {c.audience}
                    </span>
                  </div>
                  {(lang === "en" || lang === "both") && (
                    <p className="text-sm font-extrabold text-white">{c.titleEn}</p>
                  )}
                  {(lang === "kn" || lang === "both") && (
                    <p className="text-[13px] font-bold text-amber-200">{c.titleKn}</p>
                  )}
                  <p className="text-[11px] font-semibold text-teal-200/90">
                    👉 {lang === "kn" ? c.whereToTapKn : c.whereToTapEn}
                  </p>
                  {(lang === "en" || lang === "both") && (
                    <p className="text-xs text-slate-300 leading-relaxed">{c.narrationEn}</p>
                  )}
                  {(lang === "kn" || lang === "both") && (
                    <p className="text-xs text-amber-100/90 leading-relaxed">{c.narrationKn}</p>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
