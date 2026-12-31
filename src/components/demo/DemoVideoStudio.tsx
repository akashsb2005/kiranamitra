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
  MessageCircle,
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
const FONT_STACK = 'system-ui, -apple-system, "Noto Sans Kannada", "Tunga", sans-serif';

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

function drawWrapText(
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
  let lines = 0;
  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxW && line) {
      lines++;
      if (lines >= maxLines) {
        ctx.fillText(`${line.slice(0, Math.max(0, line.length - 1))}…`, x, cy);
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

function drawCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill = "#ffffff",
  stroke = "rgba(226,232,240,0.9)",
  r = 22
) {
  ctx.save();
  ctx.shadowColor = "rgba(2, 6, 23, 0.35)";
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 12;
  rr(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
  rr(ctx, x, y, w, h, r);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  label: string,
  bg: string,
  color: string,
  padX = 12,
  fontSize = 12
) {
  ctx.font = `700 ${fontSize}px ${FONT_STACK}`;
  const tw = ctx.measureText(label).width;
  const pw = tw + padX * 2;
  const ph = fontSize + 14;
  rr(ctx, x, y, pw, ph, ph / 2);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.fillStyle = color;
  ctx.fillText(label, x + padX, y + fontSize + 5);
  return pw;
}

function drawTapRipple(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  localT: number,
  accent: string
) {
  const pulse = (localT * 0.95) % 1;
  ctx.save();
  ctx.strokeStyle = accent;
  ctx.globalAlpha = (1 - pulse) * 0.9;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, 9 + pulse * 30, 0, Math.PI * 2);
  ctx.stroke();

  ctx.globalAlpha = 0.95;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(x, y, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();
}

function drawPhoneFrame(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  title: string,
  accent: string
) {
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.5)";
  ctx.shadowBlur = 38;
  ctx.shadowOffsetY = 16;
  rr(ctx, x, y, w, h, 34);
  ctx.fillStyle = "#0f172a";
  ctx.fill();
  ctx.restore();

  rr(ctx, x + 8, y + 8, w - 16, h - 16, 26);
  ctx.fillStyle = "#f8fafc";
  ctx.fill();

  rr(ctx, x + w / 2 - 40, y + 14, 80, 14, 7);
  ctx.fillStyle = "#0f172a";
  ctx.fill();

  rr(ctx, x + 8, y + 34, w - 16, 42, 0);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.fillStyle = "#e2e8f0";
  ctx.fillRect(x + 8, y + 76, w - 16, 1);

  rr(ctx, x + 22, y + 43, 24, 24, 7);
  ctx.fillStyle = accent;
  ctx.fill();
  ctx.fillStyle = "#0f172a";
  ctx.font = `800 14px ${FONT_STACK}`;
  ctx.fillText(title, x + 54, y + 60);
}

function drawMiniQr(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  rr(ctx, x, y, size, size, 16);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 2;
  ctx.stroke();

  const cells = 11;
  const pad = 14;
  const cs = (size - pad * 2) / cells;
  ctx.fillStyle = "#0f172a";
  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      const corner =
        (r < 3 && c < 3) || (r < 3 && c >= cells - 3) || (r >= cells - 3 && c < 3);
      const hash = (r * 31 + c * 17 + r * c * 7) % 10 < 5;
      if (corner || hash) {
        ctx.fillRect(x + pad + c * cs, y + pad + r * cs, cs - 1.5, cs - 1.5);
      }
    }
  }
}

function drawScene(
  ctx: CanvasRenderingContext2D,
  chapter: DemoChapter,
  localT: number,
  globalT: number
) {
  const enter = easeOut(localT / 0.65);
  const floatY = Math.sin(globalT * 1.4) * 4;
  const rx = 648;
  const ry = 92 + (1 - enter) * 22 + floatY;
  const cw = 576;
  const ch = 418;

  ctx.save();
  ctx.globalAlpha = enter;

  switch (chapter.scene) {
    case "intro": {
      drawCard(ctx, rx, ry, cw, ch, "rgba(15,23,42,0.8)", "rgba(94,234,212,0.3)", 26);
      ctx.fillStyle = "#5eead4";
      ctx.font = `800 13px ${FONT_STACK}`;
      ctx.fillText("KIRANAMITRA · OWNER + CUSTOMER", rx + 28, ry + 38);
      ctx.fillStyle = "#ffffff";
      ctx.font = `800 24px ${FONT_STACK}`;
      ctx.fillText("16+ Shop Types · 1 Simple App", rx + 28, ry + 72);

      const items = [
        ["Grocery / Kirana", "#14b8a6"],
        ["Wholesale Spices", "#f59e0b"],
        ["Wholesale Stationery", "#6366f1"],
        ["Dry Fruits & Nuts", "#10b981"],
        ["Bakery & Sweets", "#ec4899"],
        ["Wholesale Textiles", "#0ea5e9"],
        ["Furniture & Decor", "#8b5cf6"],
        ["Gifts & Pooja", "#f97316"],
      ];
      items.forEach(([lbl, col], i) => {
        const cx = rx + 28 + (i % 2) * 266;
        const cy = ry + 100 + Math.floor(i / 2) * 60;
        rr(ctx, cx, cy, 250, 46, 14);
        ctx.fillStyle = "rgba(255,255,255,0.08)";
        ctx.fill();
        ctx.strokeStyle = `${col}99`;
        ctx.stroke();
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(cx + 20, cy + 23, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#f8fafc";
        ctx.font = `700 15px ${FONT_STACK}`;
        ctx.fillText(lbl, cx + 36, cy + 28);
      });

      drawPill(ctx, rx + 28, ry + 356, "ENGLISH + ಕನ್ನಡ", "#0d9488", "#ffffff", 16, 12);
      drawPill(ctx, rx + 195, ry + 356, "OFFLINE + ONLINE", "#7c3aed", "#ffffff", 16, 12);
      drawPill(ctx, rx + 382, ry + 356, "₹299 / MO", "#f59e0b", "#0f172a", 16, 12);
      break;
    }

    case "login": {
      drawCard(ctx, rx + 68, ry + 6, 440, 404, "#ffffff", "#e2e8f0", 26);
      drawPill(ctx, rx + 96, ry + 32, "DIRECT SIGN IN", "#e0f2fe", "#0369a1", 12, 11);
      ctx.fillStyle = "#0f172a";
      ctx.font = `800 22px ${FONT_STACK}`;
      ctx.fillText("Shop Owner Login", rx + 96, ry + 86);
      ctx.fillStyle = "#64748b";
      ctx.font = `600 12px ${FONT_STACK}`;
      ctx.fillText("Stays signed in even after closing app!", rx + 96, ry + 108);

      const fields = [
        ["Email Address", "lakshmi.store@gmail.com"],
        ["Password", "••••••••"],
      ];
      fields.forEach(([l, v], i) => {
        const fy = ry + 138 + i * 78;
        ctx.fillStyle = "#334155";
        ctx.font = `700 12px ${FONT_STACK}`;
        ctx.fillText(l, rx + 96, fy);
        rr(ctx, rx + 96, fy + 8, 384, 46, 14);
        ctx.fillStyle = "#f8fafc";
        ctx.fill();
        ctx.strokeStyle = "#cbd5e1";
        ctx.stroke();
        ctx.fillStyle = "#0f172a";
        ctx.font = `700 15px ${FONT_STACK}`;
        ctx.fillText(v, rx + 114, fy + 36);
      });

      rr(ctx, rx + 96, ry + 306, 384, 48, 16);
      ctx.fillStyle = "#0f766e";
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = `800 16px ${FONT_STACK}`;
      ctx.fillText("Sign In Straight to My Shop →", rx + 170, ry + 336);
      ctx.fillStyle = "#0f766e";
      ctx.font = `700 12px ${FONT_STACK}`;
      ctx.fillText("✓ No email link waiting  ·  ✓ Multi-shop safe", rx + 138, ry + 382);
      drawTapRipple(ctx, rx + 410, ry + 330, localT, "#5eead4");
      break;
    }

    case "onboarding": {
      drawCard(ctx, rx, ry, cw, ch, "#ffffff", "#e2e8f0", 26);
      ctx.fillStyle = "#0f172a";
      ctx.font = `800 20px ${FONT_STACK}`;
      ctx.fillText("First-Time Shop Setup", rx + 26, ry + 42);

      const rows = [
        ["Shop Name", "Sri Lakshmi Spices & Grocery"],
        ["Mobile & UPI", "9845012345  ·  lakshmi@okaxis"],
        ["Shop Type (16 choices)", "Wholesale Spice & Dry Fruits ▾"],
        ["Public QR Link", "kiranamitra-omega.vercel.app/s/sri-lakshmi"],
      ];
      rows.forEach(([l, v], i) => {
        const fy = ry + 68 + i * 66;
        ctx.fillStyle = "#475569";
        ctx.font = `700 12px ${FONT_STACK}`;
        ctx.fillText(l, rx + 26, fy + 10);
        rr(ctx, rx + 26, fy + 16, cw - 52, 40, 12);
        ctx.fillStyle = i === 2 ? "#f0fdfa" : "#f8fafc";
        ctx.fill();
        ctx.strokeStyle = i === 2 ? "#0d9488" : "#cbd5e1";
        ctx.lineWidth = i === 2 ? 2 : 1.2;
        ctx.stroke();
        ctx.fillStyle = "#0f172a";
        ctx.font = `700 14px ${FONT_STACK}`;
        ctx.fillText(v, rx + 40, fy + 41);
      });

      ctx.fillStyle = "#059669";
      ctx.font = `700 13px ${FONT_STACK}`;
      ctx.fillText("☑ Auto-add starter categories (Whole Spices, Chillies, Dry Fruits...)", rx + 26, ry + 344);
      rr(ctx, rx + 26, ry + 358, cw - 52, 44, 14);
      ctx.fillStyle = "#0f766e";
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = `800 15px ${FONT_STACK}`;
      ctx.fillText("Create My Shop & Start Free Trial →", rx + 150, ry + 385);
      drawTapRipple(ctx, rx + 465, ry + 380, localT, "#5eead4");
      break;
    }

    case "dashboard_nav": {
      drawCard(ctx, rx, ry, cw, ch, "#f8fafc", "#e2e8f0", 26);
      // Left sidebar mini
      rr(ctx, rx + 12, ry + 12, 134, ch - 24, 18);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.strokeStyle = "#e2e8f0";
      ctx.stroke();
      const navs = ["Dashboard", "Billing", "Orders", "Products", "Stock-In", "Udhaar", "Reports", "Settings"];
      navs.forEach((nm, i) => {
        const ny = ry + 30 + i * 44;
        if (i === 0) {
          rr(ctx, rx + 20, ny, 118, 34, 10);
          ctx.fillStyle = "#0f766e";
          ctx.fill();
        }
        ctx.fillStyle = i === 0 ? "#ffffff" : "#475569";
        ctx.font = `700 12px ${FONT_STACK}`;
        ctx.fillText(nm, rx + 34, ny + 21);
      });

      // Top bar Bell + Language
      drawPill(ctx, rx + 362, ry + 18, "🔔 Alerts (2)", "#fef3c7", "#92400e", 12, 11);
      drawPill(ctx, rx + 470, ry + 18, "EN | ಕ", "#e2e8f0", "#0f172a", 12, 11);

      // 4 KPI cards
      const kpis = [
        ["Today's Sales", "₹12,480", "#0f766e"],
        ["Today's Profit", "+₹2,190", "#059669"],
        ["Pending Orders", "3 New", "#7c3aed"],
        ["Low Stock", "4 Items", "#dc2626"],
      ];
      kpis.forEach(([l, v, c], i) => {
        const kx = rx + 162 + (i % 2) * 200;
        const ky = ry + 64 + Math.floor(i / 2) * 112;
        rr(ctx, kx, ky, 186, 98, 18);
        ctx.fillStyle = i === 0 ? "#042f2e" : "#ffffff";
        ctx.fill();
        ctx.strokeStyle = i === 0 ? "#14b8a6" : "#e2e8f0";
        ctx.stroke();
        ctx.fillStyle = i === 0 ? "#5eead4" : "#64748b";
        ctx.font = `700 12px ${FONT_STACK}`;
        ctx.fillText(l, kx + 16, ky + 32);
        ctx.fillStyle = i === 0 ? "#ffffff" : c;
        ctx.font = `900 24px ${FONT_STACK}`;
        ctx.fillText(v, kx + 16, ky + 70);
      });

      // Bottom phone nav dock preview
      rr(ctx, rx + 162, ry + 302, 386, 94, 18);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.strokeStyle = "#cbd5e1";
      ctx.stroke();
      ctx.fillStyle = "#334155";
      ctx.font = `800 12px ${FONT_STACK}`;
      ctx.fillText("📱 On Phone Bottom Bar (Always 1 Tap Away):", rx + 180, ry + 328);
      ["Home", "Billing", "Orders", "Products", "Udhaar"].forEach((nm, i) => {
        const bx = rx + 180 + i * 72;
        rr(ctx, bx, ry + 342, 64, 38, 10);
        ctx.fillStyle = i === 1 ? "#ccfbf1" : "#f1f5f9";
        ctx.fill();
        ctx.fillStyle = i === 1 ? "#0f766e" : "#334155";
        ctx.font = `700 11px ${FONT_STACK}`;
        ctx.fillText(nm, bx + 9, ry + 365);
      });
      drawTapRipple(ctx, rx + 412, ry + 30, localT, "#f59e0b");
      break;
    }

    case "products_add": {
      drawCard(ctx, rx, ry, cw, ch, "#ffffff", "#e2e8f0", 26);
      ctx.fillStyle = "#0f172a";
      ctx.font = `800 20px ${FONT_STACK}`;
      ctx.fillText("+ Add New Product", rx + 26, ry + 40);
      drawPill(ctx, rx + 400, ry + 18, "21 UNITS READY", "#dcfce7", "#166534", 12, 11);

      const grid = [
        ["Name (English)", "Guntur Red Chilli", 26, 66, 256],
        ["Name (ಕನ್ನಡ Optional)", "ಗುಂಟೂರು ಕೆಂಪು ಮೆಣಸಿನಕಾಯಿ", 296, 66, 254],
        ["Category", "Whole Spices (Bulk) ▾", 26, 144, 256],
        ["Unit (21 choices)", "Sack / Gunny Bag ▾", 296, 144, 254],
        ["Brand (Optional)", "Everest / Farm Direct", 26, 222, 256],
        ["HSN Code (GST)", "0904", 296, 222, 254],
      ] as const;

      grid.forEach(([l, v, gx, gy, gw]) => {
        ctx.fillStyle = "#475569";
        ctx.font = `700 12px ${FONT_STACK}`;
        ctx.fillText(l, rx + gx, ry + gy + 10);
        rr(ctx, rx + gx, ry + gy + 16, gw, 42, 12);
        ctx.fillStyle = "#f8fafc";
        ctx.fill();
        ctx.strokeStyle = "#cbd5e1";
        ctx.stroke();
        ctx.fillStyle = "#0f172a";
        ctx.font = `700 13px ${FONT_STACK}`;
        ctx.fillText(v, rx + gx + 12, ry + gy + 42);
      });

      ctx.fillStyle = "#0f766e";
      ctx.font = `700 13px ${FONT_STACK}`;
      ctx.fillText("☑ Show in QR Storefront Catalog   ☐ Allow loose weight (kg/g)", rx + 26, ry + 318);
      drawPill(ctx, rx + 26, ry + 350, "Save & Add Next Item", "#0f766e", "#ffffff", 24, 14);
      drawPill(ctx, rx + 245, ry + 350, "Save Product", "#0f172a", "#ffffff", 24, 14);
      drawTapRipple(ctx, rx + 115, ry + 368, localT, "#5eead4");
      break;
    }

    case "products_price": {
      drawCard(ctx, rx, ry, cw, ch, "#ffffff", "#e2e8f0", 26);
      ctx.fillStyle = "#0f172a";
      ctx.font = `800 20px ${FONT_STACK}`;
      ctx.fillText("Barcode Scan & Live Profit Preview", rx + 26, ry + 42);

      rr(ctx, rx + 26, ry + 68, 376, 52, 14);
      ctx.fillStyle = "#f8fafc";
      ctx.fill();
      ctx.strokeStyle = "#0d9488";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = "#0f172a";
      ctx.font = `800 18px ${FONT_STACK}`;
      ctx.fillText("8901491101837", rx + 46, ry + 100);
      drawPill(ctx, rx + 416, ry + 75, "📷 SCAN", "#0f766e", "#ffffff", 24, 14);

      const vals = [
        ["Buy Price (Cost)", "₹4,200"],
        ["Sell Price", "₹4,850"],
        ["GST Rate", "5%"],
      ];
      vals.forEach(([l, v], i) => {
        const vx = rx + 26 + i * 178;
        ctx.fillStyle = "#475569";
        ctx.font = `700 12px ${FONT_STACK}`;
        ctx.fillText(l, vx, ry + 158);
        rr(ctx, vx, ry + 166, 164, 52, 14);
        ctx.fillStyle = "#f8fafc";
        ctx.fill();
        ctx.strokeStyle = "#cbd5e1";
        ctx.stroke();
        ctx.fillStyle = "#0f172a";
        ctx.font = `900 20px ${FONT_STACK}`;
        ctx.fillText(v, vx + 18, ry + 199);
      });

      rr(ctx, rx + 26, ry + 244, cw - 52, 108, 18);
      ctx.fillStyle = "#ecfdf5";
      ctx.fill();
      ctx.strokeStyle = "#10b981";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = "#065f46";
      ctx.font = `800 14px ${FONT_STACK}`;
      ctx.fillText("✨ INSTANT PROFIT CALCULATION (AUTOMATIC)", rx + 48, ry + 276);
      ctx.font = `900 28px ${FONT_STACK}`;
      ctx.fillText("Profit: +₹419 / sack", rx + 48, ry + 318);
      ctx.font = `700 15px ${FONT_STACK}`;
      ctx.fillText("GST: ₹231   ·   Margin: 8.6%", rx + 335, ry + 315);

      ctx.fillStyle = "#64748b";
      ctx.font = `600 12px ${FONT_STACK}`;
      ctx.fillText("If Sell < Buy price, Reports warns you with a red LOSS alert!", rx + 26, ry + 382);
      drawTapRipple(ctx, rx + 478, ry + 94, localT, "#10b981");
      break;
    }

    case "stock_in_batches": {
      drawCard(ctx, rx, ry, cw, ch, "#ffffff", "#e2e8f0", 26);
      ctx.fillStyle = "#0f172a";
      ctx.font = `800 20px ${FONT_STACK}`;
      ctx.fillText("Same Product · Different Prices", rx + 26, ry + 42);
      ctx.fillStyle = "#64748b";
      ctx.font = `600 13px ${FONT_STACK}`;
      ctx.fillText("Almonds 1 kg — Keeps both rates separate!", rx + 26, ry + 66);

      const batches = [
        ["BATCH #1 · Old Purchase", "Buy ₹680  →  Sell ₹820", "12 kg left · Exp Feb 2027", "#f59e0b", "#fffbeb", "SELLS 1st"],
        ["BATCH #2 · New Purchase", "Buy ₹740  →  Sell ₹890", "25 kg left · Exp Aug 2027", "#0d9488", "#f0fdfa", "SELLS 2nd"],
      ];
      batches.forEach(([t, p, m, bd, bg, tag], i) => {
        const by = ry + 96 + i * 116;
        rr(ctx, rx + 26, by, cw - 52, 98, 18);
        ctx.fillStyle = bg;
        ctx.fill();
        ctx.strokeStyle = bd;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = "#0f172a";
        ctx.font = `800 16px ${FONT_STACK}`;
        ctx.fillText(t, rx + 46, by + 34);
        ctx.fillStyle = "#065f46";
        ctx.font = `800 16px ${FONT_STACK}`;
        ctx.fillText(p, rx + 46, by + 66);
        ctx.fillStyle = "#475569";
        ctx.font = `600 12px ${FONT_STACK}`;
        ctx.fillText(m, rx + 318, by + 34);
        drawPill(ctx, rx + 390, by + 50, tag, bd, "#ffffff", 16, 12);
      });

      rr(ctx, rx + 26, ry + 340, cw - 52, 54, 14);
      ctx.fillStyle = "#0f172a";
      ctx.fill();
      ctx.fillStyle = "#5eead4";
      ctx.font = `700 14px ${FONT_STACK}`;
      ctx.fillText("✓ Old stock finishes first automatically · Accurate profit!", rx + 48, ry + 372);
      break;
    }

    case "stock_adjust": {
      drawCard(ctx, rx, ry, cw, ch, "#ffffff", "#e2e8f0", 26);
      ctx.fillStyle = "#0f172a";
      ctx.font = `800 20px ${FONT_STACK}`;
      ctx.fillText("Outgoing Stock & Expiry Alerts", rx + 26, ry + 42);

      const rows = [
        ["Sugar 1 kg", "−2 kg", "Damaged packet", "#dc2626", "#fef2f2"],
        ["Turmeric 500 g", "−5 pack", "Walk-in regular", "#ea580c", "#fff7ed"],
        ["Milk Powder 1 kg", "EXP 4 DAYS", "Sell soon warning!", "#b45309", "#fffbeb"],
        ["Basmati Rice 5 kg", "LOW: 2 LEFT", "Order more stock", "#dc2626", "#fef2f2"],
      ];
      rows.forEach(([nm, badge, reason, col, bg], i) => {
        const by = ry + 74 + i * 74;
        rr(ctx, rx + 26, by, cw - 52, 60, 14);
        ctx.fillStyle = bg;
        ctx.fill();
        ctx.strokeStyle = `${col}66`;
        ctx.stroke();
        ctx.fillStyle = "#0f172a";
        ctx.font = `800 15px ${FONT_STACK}`;
        ctx.fillText(nm, rx + 44, by + 26);
        ctx.fillStyle = "#64748b";
        ctx.font = `600 12px ${FONT_STACK}`;
        ctx.fillText(reason, rx + 44, by + 46);
        drawPill(ctx, rx + 392, by + 16, badge, col, "#ffffff", 14, 11);
      });

      ctx.fillStyle = "#475569";
      ctx.font = `700 13px ${FONT_STACK}`;
      ctx.fillText("Every adjustment is saved permanently in Reports → Stock Log.", rx + 26, ry + 392);
      break;
    }

    case "billing_cart": {
      drawCard(ctx, rx, ry, cw, ch, "#ffffff", "#e2e8f0", 26);
      ctx.fillStyle = "#0f172a";
      ctx.font = `800 20px ${FONT_STACK}`;
      ctx.fillText("Counter Billing Screen", rx + 26, ry + 40);
      drawPill(ctx, rx + 398, ry + 18, "WORKS OFFLINE", "#dcfce7", "#166534", 12, 11);

      rr(ctx, rx + 26, ry + 64, cw - 52, 42, 12);
      ctx.fillStyle = "#f8fafc";
      ctx.fill();
      ctx.strokeStyle = "#cbd5e1";
      ctx.stroke();
      ctx.fillStyle = "#64748b";
      ctx.font = `600 13px ${FONT_STACK}`;
      ctx.fillText("🔍 Search item name or scan barcode...", rx + 42, ry + 90);

      const cart = [
        ["Sugar (Loose)", "Give for ₹50 → 1.11 kg", "₹50.00"],
        ["Sunflower Oil 1 L", "−   2   +", "₹310.00"],
        ["Basmati Rice 5 kg", "−   1   +", "₹520.00"],
      ];
      cart.forEach(([nm, q, p], i) => {
        const iy = ry + 124 + i * 62;
        rr(ctx, rx + 26, iy, cw - 52, 52, 14);
        ctx.fillStyle = i === 0 ? "#fffbeb" : "#f8fafc";
        ctx.fill();
        ctx.strokeStyle = i === 0 ? "#f59e0b" : "#e2e8f0";
        ctx.stroke();
        ctx.fillStyle = "#0f172a";
        ctx.font = `700 14px ${FONT_STACK}`;
        ctx.fillText(nm, rx + 42, iy + 31);
        ctx.fillStyle = i === 0 ? "#b45309" : "#334155";
        ctx.font = `700 13px ${FONT_STACK}`;
        ctx.fillText(q, rx + 230, iy + 31);
        ctx.fillStyle = "#0f172a";
        ctx.font = `900 15px ${FONT_STACK}`;
        ctx.fillText(p, rx + 458, iy + 31);
      });

      rr(ctx, rx + 26, ry + 324, cw - 52, 70, 16);
      ctx.fillStyle = "#0f172a";
      ctx.fill();
      ctx.fillStyle = "#5eead4";
      ctx.font = `700 12px ${FONT_STACK}`;
      ctx.fillText("GRAND TOTAL (Incl. GST)", rx + 46, ry + 350);
      ctx.fillStyle = "#ffffff";
      ctx.font = `900 26px ${FONT_STACK}`;
      ctx.fillText("₹880.00", rx + 46, ry + 382);
      drawPill(ctx, rx + 358, ry + 340, "Next: Choose Pay →", "#14b8a6", "#042f2e", 16, 13);
      break;
    }

    case "billing_pay_history": {
      drawCard(ctx, rx, ry, cw, ch, "#ffffff", "#e2e8f0", 26);
      ctx.fillStyle = "#0f172a";
      ctx.font = `800 20px ${FONT_STACK}`;
      ctx.fillText("Payment Choice & Bill History", rx + 26, ry + 42);

      ["CASH", "UPI", "UDHAAR", "SPLIT"].forEach((m, i) => {
        const mx = rx + 26 + i * 134;
        rr(ctx, mx, ry + 68, 122, 48, 14);
        ctx.fillStyle = i === 3 ? "#0f766e" : "#f1f5f9";
        ctx.fill();
        ctx.fillStyle = i === 3 ? "#ffffff" : "#334155";
        ctx.font = `800 14px ${FONT_STACK}`;
        ctx.fillText(m, mx + 36, ry + 98);
      });

      rr(ctx, rx + 26, ry + 132, cw - 52, 62, 14);
      ctx.fillStyle = "#f0fdfa";
      ctx.fill();
      ctx.strokeStyle = "#0d9488";
      ctx.stroke();
      ctx.fillStyle = "#0f766e";
      ctx.font = `800 14px ${FONT_STACK}`;
      ctx.fillText("Paid now: ₹500 (Cash)   ·   Added to Udhaar: ₹380", rx + 44, ry + 158);
      ctx.font = `600 12px ${FONT_STACK}`;
      ctx.fillText("Customer linked: Ramesh (@ramesh_9845) · Works for Cash/UPI too!", rx + 44, ry + 180);

      rr(ctx, rx + 26, ry + 214, cw - 52, 132, 16);
      ctx.fillStyle = "#f8fafc";
      ctx.fill();
      ctx.strokeStyle = "#e2e8f0";
      ctx.stroke();
      ctx.fillStyle = "#0f172a";
      ctx.font = `800 14px ${FONT_STACK}`;
      ctx.fillText("Recent Bill History (Reprint Anytime)", rx + 44, ry + 242);
      [
        ["BILL-00142 · Ramesh", "₹880 · SPLIT", "Print"],
        ["BILL-00141 · Walk-in", "₹240 · CASH", "Print"],
        ["BILL-00140 · Kavitha", "₹1,120 · UPI", "Print"],
      ].forEach(([a, b, c], i) => {
        const yy = ry + 268 + i * 28;
        ctx.fillStyle = "#334155";
        ctx.font = `600 13px ${FONT_STACK}`;
        ctx.fillText(a, rx + 44, yy);
        ctx.fillText(b, rx + 300, yy);
        ctx.fillStyle = "#0f766e";
        ctx.font = `800 12px ${FONT_STACK}`;
        ctx.fillText(c, rx + 468, yy);
      });

      rr(ctx, rx + 26, ry + 360, cw - 52, 42, 12);
      ctx.fillStyle = "#0f766e";
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = `800 15px ${FONT_STACK}`;
      ctx.fillText("Complete Bill & Print Receipt", rx + 180, ry + 386);
      drawTapRipple(ctx, rx + 400, ry + 380, localT, "#5eead4");
      break;
    }

    case "qr_poster": {
      drawCard(ctx, rx + 88, ry - 4, 400, 426, "#ffffff", "#0f766e", 26);
      rr(ctx, rx + 108, ry + 14, 360, 52, 14);
      ctx.fillStyle = "#0f766e";
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = `800 19px ${FONT_STACK}`;
      ctx.fillText("Scan to Order Online!", rx + 184, ry + 46);
      drawMiniQr(ctx, rx + 193, ry + 86, 190);
      ctx.fillStyle = "#0f172a";
      ctx.font = `800 20px ${FONT_STACK}`;
      ctx.fillText("Sri Lakshmi Store", rx + 206, ry + 312);
      ctx.fillStyle = "#0f766e";
      ctx.font = `700 13px ${FONT_STACK}`;
      ctx.fillText("kiranamitra-omega.vercel.app/s/sri-lakshmi", rx + 148, ry + 338);
      ctx.fillStyle = "#64748b";
      ctx.font = `600 12px ${FONT_STACK}`;
      ctx.fillText("No app download needed for customers!", rx + 178, ry + 364);
      drawPill(ctx, rx + 202, ry + 378, "PRINT POSTER / SHARE", "#ecfdf5", "#047857", 14, 11);
      break;
    }

    case "customer_scan": {
      drawPhoneFrame(ctx, rx + 124, ry - 14, 328, 448, "Sri Lakshmi Store", "#8b5cf6");
      const px = rx + 144;
      const py = ry + 74;
      drawPill(ctx, px, py, "● Live Stock & Prices", "#ecfdf5", "#047857", 10, 10);
      ([
        ["Basmati Rice 5 kg", "₹520 + GST", true],
        ["Almonds 1 kg", "₹820 + GST", true],
        ["Turmeric 500 g", "₹110 + GST", false],
      ] as const).forEach(([nm, pr, added], i) => {
        const iy = py + 38 + i * 74;
        rr(ctx, px, iy, 288, 62, 14);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ctx.strokeStyle = "#e2e8f0";
        ctx.stroke();
        ctx.fillStyle = "#0f172a";
        ctx.font = `800 14px ${FONT_STACK}`;
        ctx.fillText(nm, px + 14, iy + 27);
        ctx.fillStyle = "#64748b";
        ctx.font = `600 12px ${FONT_STACK}`;
        ctx.fillText(pr, px + 14, iy + 47);
        drawPill(ctx, px + 208, iy + 16, added ? "− 1 +" : "+ Add", added ? "#7c3aed" : "#f1f5f9", added ? "#fff" : "#0f172a", 12, 12);
      });
      rr(ctx, px, py + 282, 288, 48, 14);
      ctx.fillStyle = "#7c3aed";
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = `800 14px ${FONT_STACK}`;
      ctx.fillText("View Cart (2 items) · ₹1,340 →", px + 46, py + 311);
      drawTapRipple(ctx, px + 230, py + 306, localT, "#c4b5fd");
      break;
    }

    case "customer_pay": {
      drawPhoneFrame(ctx, rx + 124, ry - 14, 328, 448, "Checkout", "#a855f7");
      const px = rx + 144;
      const py = ry + 76;
      const opts = [
        ["1. Pay Now · UPI", "Send screenshot to owner", true],
        ["2. Cash in Shop", "Pay at pickup counter", false],
        ["3. Pay Later · Ledger", "Adds to your balance", false],
      ] as const;
      opts.forEach(([t, s, act], i) => {
        const oy = py + i * 70;
        rr(ctx, px, oy, 288, 58, 14);
        ctx.fillStyle = act ? "#faf5ff" : "#ffffff";
        ctx.fill();
        ctx.strokeStyle = act ? "#a855f7" : "#e2e8f0";
        ctx.lineWidth = act ? 2 : 1;
        ctx.stroke();
        ctx.fillStyle = "#0f172a";
        ctx.font = `800 13px ${FONT_STACK}`;
        ctx.fillText(t, px + 14, oy + 25);
        ctx.fillStyle = "#64748b";
        ctx.font = `600 11px ${FONT_STACK}`;
        ctx.fillText(s, px + 14, oy + 44);
      });
      rr(ctx, px, py + 220, 288, 44, 12);
      ctx.fillStyle = "#eff6ff";
      ctx.fill();
      ctx.strokeStyle = "#60a5fa";
      ctx.stroke();
      ctx.fillStyle = "#1d4ed8";
      ctx.font = `700 12px ${FONT_STACK}`;
      ctx.fillText("📷 Upload UPI Screenshot (Private)", px + 26, py + 247);
      rr(ctx, px, py + 278, 288, 48, 14);
      ctx.fillStyle = "#0f766e";
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = `800 15px ${FONT_STACK}`;
      ctx.fillText("Place Order Now", px + 82, py + 307);
      drawTapRipple(ctx, px + 150, py + 302, localT, "#d8b4fe");
      break;
    }

    case "customer_portal": {
      drawPhoneFrame(ctx, rx + 124, ry - 14, 328, 448, "My Account", "#ec4899");
      const px = rx + 144;
      const py = ry + 72;
      rr(ctx, px, py, 288, 92, 18);
      ctx.fillStyle = "#0f172a";
      ctx.fill();
      ctx.fillStyle = "#f9a8d4";
      ctx.font = `800 11px ${FONT_STACK}`;
      ctx.fillText("@ramesh_9845  ·  AUTO-CREATED", px + 14, py + 26);
      ctx.fillStyle = "#ffffff";
      ctx.font = `900 24px ${FONT_STACK}`;
      ctx.fillText("₹450.00 Due", px + 14, py + 58);
      ctx.fillStyle = "#94a3b8";
      ctx.font = `600 11px ${FONT_STACK}`;
      ctx.fillText("Offline & online bills all saved here", px + 14, py + 78);

      rr(ctx, px, py + 108, 288, 122, 16);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.strokeStyle = "#e2e8f0";
      ctx.stroke();
      ctx.fillStyle = "#0f172a";
      ctx.font = `800 13px ${FONT_STACK}`;
      ctx.fillText("ORD-0042 · Live Tracking", px + 14, py + 132);
      ["Placed", "Accepted", "Ready", "Done"].forEach((st, i) => {
        const sx = px + 34 + i * 74;
        const done = i <= Math.floor((localT % 6) / 1.4);
        ctx.fillStyle = done ? "#10b981" : "#cbd5e1";
        ctx.beginPath();
        ctx.arc(sx, py + 168, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = done ? "#0f172a" : "#94a3b8";
        ctx.font = `700 10px ${FONT_STACK}`;
        ctx.fillText(st, sx - 16, py + 196);
      });

      rr(ctx, px, py + 246, 288, 72, 14);
      ctx.fillStyle = "#fdf2f8";
      ctx.fill();
      ctx.fillStyle = "#9d174d";
      ctx.font = `800 12px ${FONT_STACK}`;
      ctx.fillText("🔒 Owner Profit NEVER Shown Here", px + 14, py + 274);
      ctx.fillStyle = "#475569";
      ctx.font = `600 11px ${FONT_STACK}`;
      ctx.fillText("Only items, GST, Prev & New balance.", px + 14, py + 296);
      break;
    }

    case "owner_qr_orders": {
      drawCard(ctx, rx, ry, cw, ch, "#ffffff", "#e2e8f0", 26);
      ctx.fillStyle = "#0f172a";
      ctx.font = `800 20px ${FONT_STACK}`;
      ctx.fillText("Incoming QR Order (Live Alert!)", rx + 26, ry + 42);
      drawPill(ctx, rx + 408, ry + 20, "🔔 1 NEW ORDER", "#fef3c7", "#92400e", 12, 11);

      rr(ctx, rx + 26, ry + 70, cw - 52, 232, 18);
      ctx.fillStyle = "#f0f9ff";
      ctx.fill();
      ctx.strokeStyle = "#0284c7";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = "#0f172a";
      ctx.font = `800 18px ${FONT_STACK}`;
      ctx.fillText("ORD-0042 · Ramesh (@ramesh_9845)", rx + 46, ry + 106);
      ctx.fillStyle = "#0369a1";
      ctx.font = `700 14px ${FONT_STACK}`;
      ctx.fillText("UPI · PROOF SENT · ₹630.00", rx + 46, ry + 134);
      rr(ctx, rx + 46, ry + 154, 240, 120, 14);
      ctx.fillStyle = "#e0f2fe";
      ctx.fill();
      ctx.fillStyle = "#0369a1";
      ctx.font = `800 13px ${FONT_STACK}`;
      ctx.fillText("📷 Private UPI Screenshot", rx + 76, ry + 204);
      ctx.font = `600 12px ${FONT_STACK}`;
      ctx.fillText("Check in bank app first!", rx + 92, ry + 226);

      drawPill(ctx, rx + 314, ry + 170, "✓ Confirm Mark Paid", "#059669", "#ffffff", 18, 13);
      drawPill(ctx, rx + 314, ry + 222, "Accept → Ready", "#0284c7", "#ffffff", 28, 13);

      ctx.fillStyle = "#475569";
      ctx.font = `700 13px ${FONT_STACK}`;
      ctx.fillText("Customer's phone updates instantly every time you tap a button!", rx + 26, ry + 356);
      drawTapRipple(ctx, rx + 400, ry + 188, localT, "#38bdf8");
      break;
    }

    case "owner_phone_orders": {
      drawCard(ctx, rx, ry, cw, ch, "#ffffff", "#e2e8f0", 26);
      ctx.fillStyle = "#0f172a";
      ctx.font = `800 20px ${FONT_STACK}`;
      ctx.fillText("+ New Phone / Walk-in Order", rx + 26, ry + 42);
      ctx.fillStyle = "#64748b";
      ctx.font = `600 12px ${FONT_STACK}`;
      ctx.fillText("For customers without smartphones — same stock & ledger!", rx + 26, ry + 64);

      drawPill(ctx, rx + 26, ry + 84, "📞 Phone Call Order", "#0f766e", "#ffffff", 20, 13);
      drawPill(ctx, rx + 226, ry + 84, "🏪 Walk-in Shop Order", "#f1f5f9", "#334155", 20, 13);

      [
        ["Customer", "Kavitha · 9845099887  (auto @kavitha_9887)"],
        ["Items Added", "Toor Dal 2 kg · Oil 1 L · Chilli 500 g"],
        ["Payment Mode", "Pay Later (Udhaar)  or  Cash  or  UPI"],
      ].forEach(([l, v], i) => {
        const yy = ry + 144 + i * 64;
        ctx.fillStyle = "#475569";
        ctx.font = `700 12px ${FONT_STACK}`;
        ctx.fillText(l, rx + 26, yy);
        rr(ctx, rx + 26, yy + 8, cw - 52, 42, 12);
        ctx.fillStyle = "#f8fafc";
        ctx.fill();
        ctx.strokeStyle = "#cbd5e1";
        ctx.stroke();
        ctx.fillStyle = "#0f172a";
        ctx.font = `700 14px ${FONT_STACK}`;
        ctx.fillText(v, rx + 42, yy + 34);
      });

      rr(ctx, rx + 26, ry + 350, cw - 52, 48, 14);
      ctx.fillStyle = "#0f766e";
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = `800 15px ${FONT_STACK}`;
      ctx.fillText("Create Order · Deduct Stock & Add to Portal", rx + 128, ry + 380);
      drawTapRipple(ctx, rx + 468, ry + 374, localT, "#5eead4");
      break;
    }

    case "dual_bills": {
      drawCard(ctx, rx, ry + 12, 276, 394, "#ffffff", "#0d9488", 22);
      drawPill(ctx, rx + 16, ry + 30, "1. CUSTOMER BILL", "#0f766e", "#ffffff", 12, 11);
      ctx.fillStyle = "#0f172a";
      ctx.font = `800 17px ${FONT_STACK}`;
      ctx.fillText("BILL-00142 · Ramesh", rx + 16, ry + 84);
      ctx.fillStyle = "#475569";
      ctx.font = `600 13px ${FONT_STACK}`;
      ctx.fillText("This Bill + GST:   ₹630.00", rx + 16, ry + 132);
      ctx.fillText("Previous Balance:  ₹450.00", rx + 16, ry + 164);
      ctx.fillStyle = "#0f766e";
      ctx.font = `900 17px ${FONT_STACK}`;
      ctx.fillText("New Balance:     ₹1,080.00", rx + 16, ry + 206);
      rr(ctx, rx + 16, ry + 238, 244, 62, 14);
      ctx.fillStyle = "#f0fdfa";
      ctx.fill();
      ctx.fillStyle = "#115e59";
      ctx.font = `700 12px ${FONT_STACK}`;
      ctx.fillText("✓ Zero cost/profit shown", rx + 30, ry + 266);
      ctx.fillText("✓ Send on WhatsApp / Print", rx + 30, ry + 286);

      drawCard(ctx, rx + 300, ry + 12, 276, 394, "#0f172a", "#f59e0b", 22);
      drawPill(ctx, rx + 316, ry + 30, "2. OWNER PROFIT BILL", "#f59e0b", "#0f172a", 12, 11);
      ctx.fillStyle = "#ffffff";
      ctx.font = `800 17px ${FONT_STACK}`;
      ctx.fillText("Private Profit Sheet", rx + 316, ry + 84);
      ctx.fillStyle = "#cbd5e1";
      ctx.font = `600 13px ${FONT_STACK}`;
      ctx.fillText("Net Revenue:       ₹600.00", rx + 316, ry + 132);
      ctx.fillText("Cost Price Total:  ₹465.00", rx + 316, ry + 164);
      ctx.fillStyle = "#34d399";
      ctx.font = `900 24px ${FONT_STACK}`;
      ctx.fillText("+₹135.00 Profit", rx + 316, ry + 214);
      rr(ctx, rx + 316, ry + 242, 244, 62, 14);
      ctx.fillStyle = "rgba(16,185,129,0.18)";
      ctx.fill();
      ctx.fillStyle = "#6ee7b7";
      ctx.font = `700 12px ${FONT_STACK}`;
      ctx.fillText("Margin: 22.5% · Saved!", rx + 330, ry + 270);
      ctx.fillText("Never visible to customer", rx + 330, ry + 290);
      break;
    }

    case "udhaar_360": {
      drawCard(ctx, rx, ry, cw, ch, "#042f2e", "rgba(94,234,212,0.35)", 26);
      ctx.fillStyle = "#5eead4";
      ctx.font = `800 12px ${FONT_STACK}`;
      ctx.fillText("TOTAL PRESENT BALANCE DUE (ALL CUSTOMERS)", rx + 26, ry + 38);
      ctx.fillStyle = "#ffffff";
      ctx.font = `900 38px ${FONT_STACK}`;
      ctx.fillText("₹18,450.00", rx + 26, ry + 84);
      drawPill(ctx, rx + 408, ry + 42, "LIVE SYNC ●", "#10b981", "#ffffff", 14, 11);

      [
        ["Ramesh (@ramesh_9845)", "All History: 12 bills · 4 payments", "₹1,080 DUE", "#fda4af"],
        ["Kavitha (@kavitha_9887)", "Paid ₹500 UPI · 2m ago", "₹0 SETTLED", "#6ee7b7"],
        ["Mahesh (@mahesh_7782)", "Phone order · Ledger updated", "₹2,400 DUE", "#fda4af"],
      ].forEach(([nm, sub, bal, col], i) => {
        const by = ry + 114 + i * 64;
        rr(ctx, rx + 26, by, cw - 52, 54, 14);
        ctx.fillStyle = "rgba(255,255,255,0.09)";
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.font = `700 14px ${FONT_STACK}`;
        ctx.fillText(nm, rx + 44, by + 24);
        ctx.fillStyle = "#99f6e4";
        ctx.font = `600 11px ${FONT_STACK}`;
        ctx.fillText(sub, rx + 44, by + 42);
        ctx.fillStyle = col;
        ctx.font = `800 14px ${FONT_STACK}`;
        ctx.fillText(bal, rx + 432, by + 32);
      });

      rr(ctx, rx + 26, ry + 318, cw - 52, 76, 16);
      ctx.fillStyle = "rgba(255,255,255,0.1)";
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = `800 13px ${FONT_STACK}`;
      ctx.fillText("Tap any customer → 4 Tabs: All History · Pay · Bills · Orders", rx + 44, ry + 346);
      drawPill(ctx, rx + 44, ry + 358, "Record Payment", "#14b8a6", "#042f2e", 14, 11);
      drawPill(ctx, rx + 190, ry + 358, "WhatsApp Reminder", "#10b981", "#ffffff", 14, 11);
      drawPill(ctx, rx + 362, ry + 358, "Share Portal Link", "#7c3aed", "#ffffff", 14, 11);
      break;
    }

    case "reports_profit": {
      drawCard(ctx, rx, ry, cw, ch, "#ffffff", "#e2e8f0", 26);
      ctx.fillStyle = "#0f172a";
      ctx.font = `800 20px ${FONT_STACK}`;
      ctx.fillText("Reports, Profit & Loss Protection", rx + 26, ry + 40);
      drawPill(ctx, rx + 26, ry + 56, "Today", "#0f766e", "#fff", 14, 11);
      drawPill(ctx, rx + 100, ry + 56, "1 Month", "#f1f5f9", "#334155", 14, 11);
      drawPill(ctx, rx + 188, ry + 56, "1 Year", "#f1f5f9", "#334155", 14, 11);
      drawPill(ctx, rx + 266, ry + 56, "Custom Dates", "#f1f5f9", "#334155", 14, 11);
      drawPill(ctx, rx + 412, ry + 56, "Export CSV", "#0f172a", "#fff", 16, 11);

      rr(ctx, rx + 26, ry + 104, cw - 52, 92, 16);
      ctx.fillStyle = "#042f2e";
      ctx.fill();
      ctx.fillStyle = "#5eead4";
      ctx.font = `700 12px ${FONT_STACK}`;
      ctx.fillText("SALES ₹64,200   ·   GST ₹3,180   ·   COST ₹51,420", rx + 46, ry + 136);
      ctx.fillStyle = "#34d399";
      ctx.font = `900 30px ${FONT_STACK}`;
      ctx.fillText("Net Profit: +₹9,600", rx + 46, ry + 178);

      rr(ctx, rx + 26, ry + 214, cw - 52, 54, 14);
      ctx.fillStyle = "#fef2f2";
      ctx.fill();
      ctx.strokeStyle = "#f87171";
      ctx.stroke();
      ctx.fillStyle = "#b91c1c";
      ctx.font = `800 13px ${FONT_STACK}`;
      ctx.fillText("⚠ LOSS ALERT: 1 bill sold below cost — review price now!", rx + 44, ry + 246);

      rr(ctx, rx + 26, ry + 284, cw - 52, 62, 14);
      ctx.fillStyle = "#f8fafc";
      ctx.fill();
      ctx.strokeStyle = "#e2e8f0";
      ctx.stroke();
      ctx.fillStyle = "#0f172a";
      ctx.font = `700 13px ${FONT_STACK}`;
      ctx.fillText("Tabs: Customers (profit/person) · Bills · Orders · Stock Log", rx + 44, ry + 312);
      ctx.fillStyle = "#64748b";
      ctx.font = `600 12px ${FONT_STACK}`;
      ctx.fillText("Exact Ordered At & Updated At timestamps on every row!", rx + 44, ry + 334);

      drawPill(ctx, rx + 26, ry + 362, "💬 Refer KiranaMitra on WhatsApp", "#10b981", "#ffffff", 18, 13);
      break;
    }

    case "settings_themes_cta": {
      drawCard(ctx, rx, ry, cw, ch, "rgba(15,23,42,0.86)", "rgba(192,132,252,0.45)", 26);
      ctx.fillStyle = "#e9d5ff";
      ctx.font = `800 14px ${FONT_STACK}`;
      ctx.fillText("SETTINGS · STAFF · 10 3D THEMES · ₹299/MO", rx + 28, ry + 40);

      const sw = [
        ["Liquid Silk 3D", ["#0d9488", "#4f46e5"]],
        ["Aurora Borealis", ["#10b981", "#8b5cf6"]],
        ["Liquid Chrome", ["#0ea5e9", "#e879f9"]],
        ["Cosmic Galaxy", ["#7c3aed", "#0284c7"]],
        ["Holo Horizon", ["#f43f5e", "#a855f7"]],
        ["Royal Saffron", ["#f97316", "#facc15"]],
      ] as const;
      sw.forEach(([nm, [c1, c2]], i) => {
        const sx = rx + 28 + (i % 3) * 176;
        const sy = ry + 62 + Math.floor(i / 3) * 78;
        const g = ctx.createLinearGradient(sx, sy, sx + 162, sy + 64);
        g.addColorStop(0, c1);
        g.addColorStop(1, c2);
        rr(ctx, sx, sy, 162, 64, 14);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.font = `800 12px ${FONT_STACK}`;
        ctx.fillText(nm, sx + 12, sy + 46);
      });

      rr(ctx, rx + 28, ry + 230, cw - 56, 62, 14);
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      ctx.fill();
      ctx.fillStyle = "#e2e8f0";
      ctx.font = `700 13px ${FONT_STACK}`;
      ctx.fillText("✓ Add Staff   ✓ Renew via UPI QR   ✓ IoT Alert Scale (optional)", rx + 48, ry + 266);

      rr(ctx, rx + 28, ry + 308, cw - 56, 86, 18);
      ctx.fillStyle = "rgba(20,184,166,0.22)";
      ctx.fill();
      ctx.strokeStyle = "#5eead4";
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.font = `900 22px ${FONT_STACK}`;
      ctx.fillText("Start Free Today · Only ₹299/month", rx + 96, ry + 346);
      ctx.fillStyle = "#5eead4";
      ctx.font = `700 15px ${FONT_STACK}`;
      ctx.fillText("kiranamitra-omega.vercel.app/login?mode=signup", rx + 96, ry + 376);
      break;
    }
  }

  ctx.restore();
}

function renderVideoFrame(
  ctx: CanvasRenderingContext2D,
  chapterIdx: number,
  localT: number,
  globalT: number,
  overallProgress: number,
  lang: DemoLang
) {
  const ch = DEMO_CHAPTERS[chapterIdx];

  // Rich aurora studio backdrop
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#020617");
  bg.addColorStop(0.55, "#081c28");
  bg.addColorStop(1, "#0f172a");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const g1 = ctx.createRadialGradient(
    W * (0.2 + Math.sin(globalT * 0.25) * 0.08),
    H * (0.24 + Math.cos(globalT * 0.2) * 0.08),
    20,
    W * 0.24,
    H * 0.28,
    460
  );
  g1.addColorStop(0, ch.accentSoft);
  g1.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  // Top Header
  ctx.fillStyle = "#5eead4";
  ctx.font = `800 18px ${FONT_STACK}`;
  ctx.fillText("KIRANAMITRA", 52, 48);
  ctx.fillStyle = "#94a3b8";
  ctx.font = `600 13px ${FONT_STACK}`;
  ctx.fillText(
    lang === "kn"
      ? "ಪೂರ್ಣ ಮಾಲೀಕ ಮತ್ತು ಗ್ರಾಹಕರ ಮಾರ್ಗದರ್ಶಿ"
      : lang === "both"
      ? "English + ಕನ್ನಡ Complete Guide"
      : "Complete Owner & Customer Training",
    200,
    47
  );

  const audColor =
    ch.audience === "CUSTOMER" ? "#ec4899" : ch.audience === "OWNER" ? "#14b8a6" : "#a855f7";
  drawPill(
    ctx,
    W - 266,
    24,
    `STEP ${ch.number}/${DEMO_CHAPTERS.length} · ${ch.audience}`,
    audColor,
    "#ffffff",
    16,
    12
  );

  // Left Copy Column
  const enter = easeOut(localT / 0.5);
  ctx.save();
  ctx.globalAlpha = enter;
  const tx = 52;
  let cy = 96 + (1 - enter) * 16;

  // WHERE TO TAP indicator
  const whereText =
    lang === "kn" ? `👉 ${ch.whereToTapKn}` : `👉 ${ch.whereToTapEn}`;
  drawPill(ctx, tx, cy, whereText.slice(0, 56), "rgba(255,255,255,0.12)", "#fde68a", 12, 11);
  cy += 58;

  // Title(s)
  if (lang === "en") {
    ctx.fillStyle = "#ffffff";
    ctx.font = `900 36px ${FONT_STACK}`;
    cy = drawWrapText(ctx, ch.titleEn, tx, cy, 558, 43, 2);
    ctx.fillStyle = "#5eead4";
    ctx.font = `700 18px ${FONT_STACK}`;
    cy = drawWrapText(ctx, ch.taglineEn, tx, cy + 8, 558, 24, 2);
  } else if (lang === "kn") {
    ctx.fillStyle = "#ffffff";
    ctx.font = `900 30px ${FONT_STACK}`;
    cy = drawWrapText(ctx, ch.titleKn, tx, cy, 558, 40, 2);
    ctx.fillStyle = "#5eead4";
    ctx.font = `700 17px ${FONT_STACK}`;
    cy = drawWrapText(ctx, ch.taglineKn, tx, cy + 8, 558, 24, 2);
  } else {
    ctx.fillStyle = "#ffffff";
    ctx.font = `900 28px ${FONT_STACK}`;
    cy = drawWrapText(ctx, ch.titleEn, tx, cy, 558, 34, 2);
    ctx.fillStyle = "#fde68a";
    ctx.font = `800 22px ${FONT_STACK}`;
    cy = drawWrapText(ctx, ch.titleKn, tx, cy + 6, 558, 30, 2);
    ctx.fillStyle = "#5eead4";
    ctx.font = `700 15px ${FONT_STACK}`;
    cy = drawWrapText(ctx, ch.taglineEn, tx, cy + 8, 558, 20, 2);
  }

  // Highlights
  const bullets = lang === "kn" ? ch.highlightsKn : ch.highlightsEn;
  let hy = Math.max(cy + 26, 300);
  bullets.forEach((hl, i) => {
    const hEnter = easeOut((localT - 0.12 - i * 0.1) / 0.35);
    ctx.save();
    ctx.globalAlpha = enter * hEnter;
    ctx.fillStyle = ch.accent;
    ctx.beginPath();
    ctx.arc(tx + 9, hy - 5, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e2e8f0";
    ctx.font = `600 ${lang === "kn" ? 16 : 17}px ${FONT_STACK}`;
    hy = drawWrapText(ctx, hl, tx + 26, hy + 1, 530, 24, 2) + 12;
    ctx.restore();
  });
  ctx.restore();

  // Right animated app screen
  drawScene(ctx, ch, localT, globalT);

  // Bottom Subtitle Bar (supports single language OR bilingual EN + ಕನ್ನಡ!)
  const subH = lang === "both" ? 132 : 84;
  const subY = H - subH - 18;
  rr(ctx, 42, subY, W - 84, subH, 18);
  ctx.fillStyle = "rgba(2, 6, 23, 0.85)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.16)";
  ctx.lineWidth = 1.2;
  ctx.stroke();

  if (lang === "en") {
    ctx.fillStyle = "#f8fafc";
    ctx.font = `600 16px ${FONT_STACK}`;
    drawWrapText(ctx, ch.narrationEn, 64, subY + 30, W - 128, 22, 3);
  } else if (lang === "kn") {
    ctx.fillStyle = "#fef9c3";
    ctx.font = `600 15.5px ${FONT_STACK}`;
    drawWrapText(ctx, ch.narrationKn, 64, subY + 30, W - 128, 23, 3);
  } else {
    ctx.fillStyle = "#f8fafc";
    ctx.font = `600 14px ${FONT_STACK}`;
    const nextY = drawWrapText(ctx, `EN: ${ch.narrationEn}`, 64, subY + 26, W - 128, 19, 3);
    ctx.fillStyle = "#fde68a";
    ctx.font = `600 13.5px ${FONT_STACK}`;
    drawWrapText(ctx, `ಕನ್ನಡ: ${ch.narrationKn}`, 64, Math.max(nextY + 6, subY + 76), W - 128, 19, 2);
  }

  // Timeline progress bar
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.fillRect(0, H - 8, W, 8);
  const pg = ctx.createLinearGradient(0, 0, W, 0);
  pg.addColorStop(0, "#14b8a6");
  pg.addColorStop(0.5, "#38bdf8");
  pg.addColorStop(1, "#a855f7");
  ctx.fillStyle = pg;
  ctx.fillRect(0, H - 8, W * overallProgress, 8);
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
  const [exportProgress, setExportProgress] = useState(0);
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

  const speakChapter = useCallback(
    (idx: number, selectedLang: DemoLang) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
      window.speechSynthesis.cancel();
      setVoiceNote(null);
      const ch = DEMO_CHAPTERS[idx];
      const voices = window.speechSynthesis.getVoices();
      const knVoice = voices.find((v) => v.lang.toLowerCase().startsWith("kn"));
      const enVoice =
        voices.find((v) => v.lang.toLowerCase() === "en-in") ||
        voices.find((v) => v.lang.toLowerCase().startsWith("en"));

      const queue: SpeechSynthesisUtterance[] = [];
      if (selectedLang === "en" || selectedLang === "both") {
        const u = new SpeechSynthesisUtterance(`${ch.titleEn}. ${ch.narrationEn}`);
        u.lang = "en-IN";
        if (enVoice) u.voice = enVoice;
        u.rate = Math.min(1.3, speedRef.current * 0.94);
        queue.push(u);
      }
      if (selectedLang === "kn" || selectedLang === "both") {
        if (!knVoice) {
          setVoiceNote(
            "Tip: If Kannada voice isn't installed on this device, read the big yellow Kannada subtitles shown right inside the video (or open on Chrome Android with Google Speech Kannada pack)."
          );
        } else {
          const u = new SpeechSynthesisUtterance(`${ch.titleKn}. ${ch.narrationKn}`);
          u.lang = "kn-IN";
          u.voice = knVoice;
          u.rate = Math.min(1.2, speedRef.current * 0.92);
          queue.push(u);
        }
      }
      queue.forEach((u) => window.speechSynthesis.speak(u));
    },
    []
  );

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

  // Main 60fps animation loop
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

      const elapsedBefore = DEMO_CHAPTERS.slice(0, chapterIdxRef.current).reduce(
        (s, c) => s + c.durationSec,
        0
      );
      const overall = Math.min(
        1,
        (elapsedBefore + localTimeRef.current) / TOTAL_DEMO_SECONDS
      );

      renderVideoFrame(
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
      setExportMsg("Video download works best in Chrome or Edge on desktop/Android.");
      return;
    }

    setExportMsg(null);
    setExporting(true);
    setPlaying(false);
    setExportProgress(0);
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
        videoBitsPerSecond: 2_800_000,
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

      // Crisp 5s per chapter export (~100s full 20-chapter HD training video)
      const perChapterSec = 5;
      const fps = 20;
      const totalFrames = DEMO_CHAPTERS.length * perChapterSec * fps;
      let frameNo = 0;

      for (let ci = 0; ci < DEMO_CHAPTERS.length; ci++) {
        chapterIdxRef.current = ci;
        setChapterIdx(ci);
        for (let f = 0; f < perChapterSec * fps; f++) {
          const lt = (f / fps) * (DEMO_CHAPTERS[ci].durationSec / perChapterSec);
          const overall = frameNo / totalFrames;
          renderVideoFrame(ctx, ci, lt, frameNo / fps, overall, langRef.current);
          frameNo++;
          if (f % 5 === 0) {
            setExportProgress(Math.round(overall * 100));
            await new Promise((r) => setTimeout(r, 40));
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
      setExportProgress(100);
      setExportMsg(`Downloaded ${fileName}! Ready to send on WhatsApp, YouTube, or Instagram.`);
    } catch (err) {
      setExportMsg(err instanceof Error ? err.message : "Could not export video");
    } finally {
      setExporting(false);
      localTimeRef.current = 0;
      setPlaying(true);
    }
  }

  const chapter = DEMO_CHAPTERS[chapterIdx];
  const shareUrl = "https://kiranamitra-omega.vercel.app/demo";
  const waShareHref = `https://wa.me/?text=${encodeURIComponent(
    `ಕಿರಾಣಿಮಿತ್ರ ಪೂರ್ಣ ಟ್ರೈನಿಂಗ್ ವಿಡಿಯೋ (English + ಕನ್ನಡ)!\nWatch every single button & feature — Owner + Customer side:\n${shareUrl}`
  )}`;

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-white/10 bg-slate-950/90 backdrop-blur px-4 py-3 pt-safe">
        <div className="mx-auto flex flex-wrap max-w-6xl items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link
              href="/"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 shrink-0"
              title="Back to Home"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-600 shrink-0">
              <Store className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold">
                KiranaMitra Complete Training Video
              </p>
              <p className="text-[11px] text-teal-300">
                20 Chapters · English + ಕನ್ನಡ · Every Corner Explained Simply
              </p>
            </div>
          </div>

          {/* Language Switcher */}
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
        {/* Video Cinema Player */}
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
                  Recording {lang.toUpperCase()} HD Video… {exportProgress}%
                </p>
                <p className="text-xs text-slate-300 max-w-sm">
                  Keep this tab open while all 20 chapters render into an HD video file!
                </p>
                <div className="w-64 h-2.5 rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-teal-400 to-purple-500 transition-all"
                    style={{ width: `${exportProgress}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Controls */}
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
                title="Restart from Step 01"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <span className="ml-1 text-xs font-bold text-slate-300 tabular-nums">
                {chapter.number}/{DEMO_CHAPTERS.length} ·{" "}
                {Math.min(chapter.durationSec, Math.floor(localTime))}s / {chapter.durationSec}s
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
                onClick={() =>
                  setSpeed((s) => (s === 1 ? 1.25 : s === 1.25 ? 1.5 : 1))
                }
                disabled={exporting}
                className="rounded-xl bg-white/10 px-3 py-2 text-xs font-bold text-slate-200 hover:bg-white/20 cursor-pointer tabular-nums"
              >
                {speed}×
              </button>
              <button
                type="button"
                onClick={handleFullscreen}
                className="rounded-xl bg-white/10 p-2 text-slate-200 hover:bg-white/20 cursor-pointer"
                title="Fullscreen"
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
                {exporting ? `${exportProgress}%` : `Download (${lang.toUpperCase()})`}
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

        {/* Share CTA Strip */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 p-4">
          <div>
            <p className="text-sm font-extrabold">
              Share this easy English + ಕನ್ನಡ Guide with Shop Owners
            </p>
            <p className="text-xs text-slate-400">
              Even first-time smartphone users can learn every button in minutes! Link:{" "}
              <code>{shareUrl}</code>
            </p>
          </div>
          <div className="flex gap-2 shrink-0">
            <a
              href={waShareHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-emerald-500"
            >
              <Share2 className="h-3.5 w-3.5" />
              <MessageCircle className="h-3.5 w-3.5 hidden" />
              Share on WhatsApp
            </a>
            <Link href="/login?mode=signup">
              <Button size="sm">Start Free Trial</Button>
            </Link>
          </div>
        </div>

        {/* Complete 20-Chapter Step-by-Step Guide Cards */}
        <section className="space-y-3">
          <h2 className="text-base font-extrabold text-white">
            {lang === "kn"
              ? "ಎಲ್ಲಾ 20 ಹಂತಗಳು — ನೇರವಾಗಿ ನೋಡಲು ಯಾವುದೇ ಕಾರ್ಡ್ ಒತ್ತಿ"
              : lang === "both"
              ? "All 20 Steps (English + ಕನ್ನಡ) — Tap any card to jump there"
              : "All 20 Steps — Tap any card to jump straight there"}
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
                          : "bg-purple-500/25 text-purple-200"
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
