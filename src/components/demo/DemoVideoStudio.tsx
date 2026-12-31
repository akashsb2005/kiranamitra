"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Download,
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
import { DEMO_CHAPTERS, TOTAL_DEMO_SECONDS, type DemoChapter } from "@/components/demo/demoChapters";
import { Button } from "@/components/ui/Button";

const W = 1280;
const H = 720;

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
  lineH: number
) {
  const words = text.split(" ");
  let line = "";
  let cy = y;
  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, cy);
      line = words[i];
      cy += lineH;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, cy);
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
  fontSize = 13
) {
  ctx.font = `700 ${fontSize}px system-ui, -apple-system, sans-serif`;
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
  const pulse = (localT * 0.9) % 1;
  ctx.save();
  ctx.strokeStyle = accent;
  ctx.globalAlpha = (1 - pulse) * 0.85;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, 10 + pulse * 34, 0, Math.PI * 2);
  ctx.stroke();

  ctx.globalAlpha = 0.95;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(x, y, 7, 0, Math.PI * 2);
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
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 18;
  rr(ctx, x, y, w, h, 36);
  ctx.fillStyle = "#0f172a";
  ctx.fill();
  ctx.restore();

  rr(ctx, x + 8, y + 8, w - 16, h - 16, 28);
  ctx.fillStyle = "#f8fafc";
  ctx.fill();

  // Notch bar
  rr(ctx, x + w / 2 - 42, y + 14, 84, 16, 8);
  ctx.fillStyle = "#0f172a";
  ctx.fill();

  // App top bar inside phone
  rr(ctx, x + 8, y + 36, w - 16, 44, 0);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.fillStyle = "#e2e8f0";
  ctx.fillRect(x + 8, y + 80, w - 16, 1);

  rr(ctx, x + 22, y + 46, 26, 26, 8);
  ctx.fillStyle = accent;
  ctx.fill();
  ctx.fillStyle = "#0f172a";
  ctx.font = "800 15px system-ui, sans-serif";
  ctx.fillText(title, x + 56, y + 64);
}

function drawMiniQr(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  rr(ctx, x, y, size, size, 16);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 2;
  ctx.stroke();

  const cells = 11;
  const pad = 16;
  const cs = (size - pad * 2) / cells;
  ctx.fillStyle = "#0f172a";
  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      const corner =
        (r < 3 && c < 3) || (r < 3 && c >= cells - 3) || (r >= cells - 3 && c < 3);
      const hash = ((r * 31 + c * 17 + r * c * 7) % 10) < 5;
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
  const enter = easeOut(localT / 0.7);
  const floatY = Math.sin(globalT * 1.4) * 5;
  const rx = 640; // Right mockup area starts here
  const ry = 108 + (1 - enter) * 26 + floatY;

  ctx.save();
  ctx.globalAlpha = enter;

  switch (chapter.scene) {
    case "intro": {
      const tags = [
        ["Grocery / Kirana", "#14b8a6"],
        ["Wholesale Spices", "#f59e0b"],
        ["Wholesale Stationery", "#6366f1"],
        ["Dry Fruits & Nuts", "#10b981"],
        ["Bakery & Sweets", "#ec4899"],
        ["Textiles & Garments", "#0ea5e9"],
        ["Furniture & Decor", "#8b5cf6"],
        ["Gifts & Pooja", "#f97316"],
      ];
      drawCard(ctx, rx, ry, 580, 412, "rgba(15,23,42,0.78)", "rgba(94,234,212,0.28)", 28);
      ctx.fillStyle = "#5eead4";
      ctx.font = "800 15px system-ui, sans-serif";
      ctx.fillText("KIRANAMITRA PLATFORM ECOSYSTEM", rx + 30, ry + 42);
      ctx.fillStyle = "#ffffff";
      ctx.font = "800 28px system-ui, sans-serif";
      ctx.fillText("One Counter for Every Business", rx + 30, ry + 82);

      tags.forEach(([label, color], idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const cx = rx + 30 + col * 268;
        const cy = ry + 114 + row * 62;
        const pulse = easeOut((localT - idx * 0.08) / 0.4);
        ctx.save();
        ctx.globalAlpha = enter * pulse;
        rr(ctx, cx, cy, 250, 48, 16);
        ctx.fillStyle = "rgba(255,255,255,0.08)";
        ctx.fill();
        ctx.strokeStyle = `${color}88`;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(cx + 22, cy + 24, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#f8fafc";
        ctx.font = "700 16px system-ui, sans-serif";
        ctx.fillText(label, cx + 40, cy + 30);
        ctx.restore();
      });

      drawPill(ctx, rx + 30, ry + 364, "OWNER APP + WEB", "#0d9488", "#ffffff", 16, 12);
      drawPill(ctx, rx + 210, ry + 364, "CUSTOMER QR STORE", "#7c3aed", "#ffffff", 16, 12);
      drawPill(ctx, rx + 405, ry + 364, "₹299 / MO", "#f59e0b", "#0f172a", 16, 12);
      break;
    }

    case "onboarding": {
      drawCard(ctx, rx, ry, 580, 420, "#ffffff", "#e2e8f0", 28);
      ctx.fillStyle = "#0f172a";
      ctx.font = "800 22px system-ui, sans-serif";
      ctx.fillText("Create Your Shop (60 seconds)", rx + 28, ry + 44);
      ctx.fillStyle = "#64748b";
      ctx.font = "600 13px system-ui, sans-serif";
      ctx.fillText("No email link wait · Direct sign-in & stays logged in", rx + 28, ry + 68);

      const fields = [
        ["Shop Name", "Sri Lakshmi Wholesale Spices"],
        ["Public QR Link", "kiranamitra-omega.vercel.app/s/sri-lakshmi"],
        ["Business Type", "Wholesale Spice & Dry Fruits Merchant ▾"],
      ];
      fields.forEach(([lbl, val], i) => {
        const fy = ry + 96 + i * 74;
        ctx.fillStyle = "#334155";
        ctx.font = "700 13px system-ui, sans-serif";
        ctx.fillText(lbl, rx + 28, fy);
        rr(ctx, rx + 28, fy + 8, 524, 44, 14);
        ctx.fillStyle = i === 2 ? "#f0fdfa" : "#f8fafc";
        ctx.fill();
        ctx.strokeStyle = i === 2 ? "#0d9488" : "#cbd5e1";
        ctx.lineWidth = i === 2 ? 2 : 1.2;
        ctx.stroke();
        ctx.fillStyle = "#0f172a";
        ctx.font = "600 15px system-ui, sans-serif";
        ctx.fillText(val, rx + 44, fy + 36);
      });

      ctx.fillStyle = "#0f766e";
      ctx.font = "700 13px system-ui, sans-serif";
      ctx.fillText("✓ Auto-added starter categories: Whole Spices, Chillies, Dry Fruits, Herbs", rx + 28, ry + 332);

      rr(ctx, rx + 28, ry + 350, 524, 48, 16);
      ctx.fillStyle = "#0f766e";
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "800 16px system-ui, sans-serif";
      ctx.fillText("Start 10-Min Free Trial & Open Dashboard →", rx + 128, ry + 380);

      drawTapRipple(ctx, rx + 470, ry + 374, localT, "#5eead4");
      break;
    }

    case "products": {
      drawCard(ctx, rx, ry, 580, 420, "#ffffff", "#e2e8f0", 28);
      ctx.fillStyle = "#0f172a";
      ctx.font = "800 22px system-ui, sans-serif";
      ctx.fillText("+ Add Product (Wholesale & Retail)", rx + 28, ry + 44);

      const grid = [
        ["Product", "Guntur Red Chilli (25 kg)", 28, 72, 320],
        ["Barcode", "8901491101837 [SCAN]", 364, 72, 188],
        ["Brand", "Everest / Farm Direct", 28, 152, 250],
        ["HSN Code (GST)", "0904 · 5% GST", 296, 152, 256],
        ["Unit (21 choices)", "Sack / Gunny Bag (25 kg)", 28, 232, 250],
        ["Buy → Sell Price", "₹4,200 → ₹4,850", 296, 232, 256],
      ] as const;

      grid.forEach(([lbl, val, gx, gy, gw]) => {
        ctx.fillStyle = "#475569";
        ctx.font = "700 12px system-ui, sans-serif";
        ctx.fillText(lbl, rx + gx, ry + gy + 12);
        rr(ctx, rx + gx, ry + gy + 20, gw, 44, 14);
        ctx.fillStyle = "#f8fafc";
        ctx.fill();
        ctx.strokeStyle = "#cbd5e1";
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = "#0f172a";
        ctx.font = "700 14px system-ui, sans-serif";
        ctx.fillText(val, rx + gx + 14, ry + gy + 47);
      });

      rr(ctx, rx + 28, ry + 318, 524, 44, 14);
      ctx.fillStyle = "#ecfdf5";
      ctx.fill();
      ctx.strokeStyle = "#6ee7b7";
      ctx.stroke();
      ctx.fillStyle = "#065f46";
      ctx.font = "800 14px system-ui, sans-serif";
      ctx.fillText("✨ Live Profit Preview: +₹419 / sack · GST: ₹231 · Margin: 8.6%", rx + 44, ry + 345);

      drawPill(ctx, rx + 28, ry + 374, "Save & Add Next", "#0f766e", "#ffffff", 20, 13);
      drawPill(ctx, rx + 195, ry + 374, "Go to Stock In →", "#e2e8f0", "#0f172a", 18, 13);
      drawTapRipple(ctx, rx + 100, ry + 388, localT, "#10b981");
      break;
    }

    case "billing": {
      drawCard(ctx, rx, ry, 580, 420, "#ffffff", "#e2e8f0", 28);
      ctx.fillStyle = "#0f172a";
      ctx.font = "800 22px system-ui, sans-serif";
      ctx.fillText("Fast Counter Billing", rx + 28, ry + 44);
      drawPill(ctx, rx + 412, ry + 22, "OFFLINE READY", "#dcfce7", "#166534", 12, 11);

      const items = [
        ["Basmati Rice 5 kg", "1 × ₹520", "₹520.00"],
        ["Turmeric Powder 500 g", "2 × ₹110", "₹220.00"],
        ["Sunflower Oil 1 L", "2 × ₹155", "₹310.00"],
      ];
      items.forEach(([nm, q, amt], i) => {
        const iy = ry + 78 + i * 52;
        rr(ctx, rx + 28, iy, 524, 44, 12);
        ctx.fillStyle = "#f8fafc";
        ctx.fill();
        ctx.fillStyle = "#0f172a";
        ctx.font = "700 14px system-ui, sans-serif";
        ctx.fillText(nm, rx + 44, iy + 27);
        ctx.fillStyle = "#64748b";
        ctx.font = "600 13px system-ui, sans-serif";
        ctx.fillText(q, rx + 310, iy + 27);
        ctx.fillStyle = "#0f172a";
        ctx.font = "800 15px system-ui, sans-serif";
        ctx.fillText(amt, rx + 458, iy + 27);
      });

      // Payment chips
      const modes = ["CASH", "UPI", "UDHAAR", "SPLIT"];
      modes.forEach((m, i) => {
        const mx = rx + 28 + i * 133;
        rr(ctx, mx, ry + 250, 122, 40, 12);
        ctx.fillStyle = i === 1 ? "#0f766e" : "#f1f5f9";
        ctx.fill();
        ctx.fillStyle = i === 1 ? "#ffffff" : "#334155";
        ctx.font = "800 13px system-ui, sans-serif";
        ctx.fillText(m, mx + 40, ry + 275);
      });

      rr(ctx, rx + 28, ry + 304, 524, 38, 12);
      ctx.fillStyle = "#f0fdfa";
      ctx.fill();
      ctx.fillStyle = "#0f766e";
      ctx.font = "700 13px system-ui, sans-serif";
      ctx.fillText("Customer: Ramesh (@ramesh_9845) · Linked to Portal!", rx + 44, ry + 328);

      rr(ctx, rx + 28, ry + 354, 524, 48, 16);
      ctx.fillStyle = "#0f172a";
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "800 17px system-ui, sans-serif";
      ctx.fillText("Complete Bill & Print Receipt  ·  ₹1,050.00", rx + 115, ry + 384);
      break;
    }

    case "batches": {
      drawCard(ctx, rx, ry, 580, 420, "#ffffff", "#e2e8f0", 28);
      ctx.fillStyle = "#0f172a";
      ctx.font = "800 22px system-ui, sans-serif";
      ctx.fillText("Multi-Price Batches (Same Product)", rx + 28, ry + 44);
      ctx.fillStyle = "#64748b";
      ctx.font = "600 13px system-ui, sans-serif";
      ctx.fillText("Product: Almonds 1 kg — Oldest batch sells first (FIFO)", rx + 28, ry + 68);

      const batches = [
        ["BATCH #A1 · Old Stock", "Buy ₹680  →  Sell ₹820", "12 kg left · Exp: Feb 2027", "#f59e0b", "#fffbeb"],
        ["BATCH #A2 · New Lot", "Buy ₹740  →  Sell ₹890", "25 kg left · Exp: Aug 2027", "#0d9488", "#f0fdfa"],
      ];
      batches.forEach(([title, prices, meta, border, bg], i) => {
        const by = ry + 98 + i * 112;
        rr(ctx, rx + 28, by, 524, 94, 18);
        ctx.fillStyle = bg;
        ctx.fill();
        ctx.strokeStyle = border;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = "#0f172a";
        ctx.font = "800 16px system-ui, sans-serif";
        ctx.fillText(title, rx + 48, by + 32);
        ctx.font = "700 15px system-ui, sans-serif";
        ctx.fillStyle = "#065f46";
        ctx.fillText(prices, rx + 48, by + 60);
        ctx.font = "600 12px system-ui, sans-serif";
        ctx.fillStyle = "#475569";
        ctx.fillText(meta, rx + 318, by + 32);
        drawPill(ctx, rx + 365, by + 48, i === 0 ? "SELLS FIRST" : "QUEUED", border, "#ffffff", 14, 11);
      });

      rr(ctx, rx + 28, ry + 332, 524, 62, 16);
      ctx.fillStyle = "#0f172a";
      ctx.fill();
      ctx.fillStyle = "#fde68a";
      ctx.font = "800 14px system-ui, sans-serif";
      ctx.fillText("⚠ Expiry & Low-Stock Alerts run automatically", rx + 48, ry + 360);
      ctx.fillStyle = "#cbd5e1";
      ctx.font = "600 12px system-ui, sans-serif";
      ctx.fillText("Accurate profit calculation across every price change!", rx + 48, ry + 380);
      break;
    }

    case "qr_poster": {
      drawCard(ctx, rx + 85, ry - 6, 410, 444, "#ffffff", "#0f766e", 28);
      rr(ctx, rx + 105, ry + 14, 370, 56, 16);
      ctx.fillStyle = "#0f766e";
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "800 20px system-ui, sans-serif";
      ctx.fillText("Scan to Order Online!", rx + 188, ry + 49);

      drawMiniQr(ctx, rx + 190, ry + 94, 200);

      ctx.fillStyle = "#0f172a";
      ctx.font = "800 20px system-ui, sans-serif";
      ctx.fillText("Sri Lakshmi Store", rx + 206, ry + 328);
      ctx.fillStyle = "#0f766e";
      ctx.font = "700 13px system-ui, sans-serif";
      ctx.fillText("kiranamitra-omega.vercel.app/s/sri-lakshmi", rx + 148, ry + 354);
      ctx.fillStyle = "#64748b";
      ctx.font = "600 12px system-ui, sans-serif";
      ctx.fillText("UPI  ·  Cash in Shop  ·  Pay Later Ledger", rx + 178, ry + 380);
      drawPill(ctx, rx + 194, ry + 394, "NO APP DOWNLOAD NEEDED", "#ecfdf5", "#047857", 14, 11);
      break;
    }

    case "customer_browse": {
      drawPhoneFrame(ctx, rx + 120, ry - 18, 340, 468, "Sri Lakshmi Store", "#8b5cf6");
      const px = rx + 142;
      const py = ry + 78;

      ctx.fillStyle = "#0f172a";
      ctx.font = "800 15px system-ui, sans-serif";
      ctx.fillText("Your Cart (3 items)", px, py + 14);
      ctx.fillStyle = "#64748b";
      ctx.font = "600 12px system-ui, sans-serif";
      ctx.fillText("Subtotal ₹600 · GST ₹30 · Total ₹630", px, py + 34);

      const opts = [
        ["Pay Now · UPI", "Upload screenshot proof", "#7c3aed", true],
        ["Pay Now · Cash in Shop", "Pay at pickup counter", "#f1f5f9", false],
        ["Pay Later · Ledger", "Adds to your balance", "#f1f5f9", false],
      ] as const;

      opts.forEach(([t, sub, bg, active], i) => {
        const oy = py + 56 + i * 70;
        rr(ctx, px, oy, 296, 58, 16);
        ctx.fillStyle = active ? "#f5f3ff" : bg;
        ctx.fill();
        ctx.strokeStyle = active ? "#7c3aed" : "#e2e8f0";
        ctx.lineWidth = active ? 2 : 1;
        ctx.stroke();
        ctx.fillStyle = "#0f172a";
        ctx.font = "800 14px system-ui, sans-serif";
        ctx.fillText(t, px + 16, oy + 26);
        ctx.fillStyle = "#64748b";
        ctx.font = "600 12px system-ui, sans-serif";
        ctx.fillText(sub, px + 16, oy + 45);
        if (active) drawPill(ctx, px + 216, oy + 16, "SELECTED", "#7c3aed", "#fff", 10, 10);
      });

      rr(ctx, px, py + 278, 296, 44, 14);
      ctx.fillStyle = "#eff6ff";
      ctx.fill();
      ctx.strokeStyle = "#93c5fd";
      ctx.stroke();
      ctx.fillStyle = "#1d4ed8";
      ctx.font = "700 12px system-ui, sans-serif";
      ctx.fillText("📷 Uploaded UPI Screenshot (Private)", px + 24, py + 305);

      rr(ctx, px, py + 332, 296, 44, 14);
      ctx.fillStyle = "#0f766e";
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "800 15px system-ui, sans-serif";
      ctx.fillText("Place Order · ₹630.00", px + 72, py + 359);
      drawTapRipple(ctx, px + 160, py + 354, localT, "#c4b5fd");
      break;
    }

    case "customer_portal": {
      drawPhoneFrame(ctx, rx + 120, ry - 18, 340, 468, "My Account", "#ec4899");
      const px = rx + 142;
      const py = ry + 78;

      rr(ctx, px, py, 296, 98, 20);
      ctx.fillStyle = "#0f172a";
      ctx.fill();
      ctx.fillStyle = "#f9a8d4";
      ctx.font = "800 12px system-ui, sans-serif";
      ctx.fillText("@ramesh_9845  ·  CUSTOMER PORTAL", px + 16, py + 28);
      ctx.fillStyle = "#ffffff";
      ctx.font = "800 26px system-ui, sans-serif";
      ctx.fillText("₹450.00 Due", px + 16, py + 62);
      ctx.fillStyle = "#94a3b8";
      ctx.font = "600 11px system-ui, sans-serif";
      ctx.fillText("Auto-created even for offline buyers!", px + 16, py + 83);

      // Order tracker steps
      rr(ctx, px, py + 114, 296, 128, 18);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.strokeStyle = "#e2e8f0";
      ctx.stroke();
      ctx.fillStyle = "#0f172a";
      ctx.font = "800 14px system-ui, sans-serif";
      ctx.fillText("ORD-0042 · Live Status", px + 16, py + 140);

      const steps = ["Placed", "Accepted", "Ready", "Completed"];
      steps.forEach((st, i) => {
        const sx = px + 36 + i * 74;
        const done = i <= Math.floor((localT % 6) / 1.4);
        ctx.fillStyle = done ? "#10b981" : "#cbd5e1";
        ctx.beginPath();
        ctx.arc(sx, py + 178, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = done ? "#0f172a" : "#94a3b8";
        ctx.font = "700 10px system-ui, sans-serif";
        ctx.fillText(st, sx - 18, py + 206);
      });

      rr(ctx, px, py + 258, 296, 62, 16);
      ctx.fillStyle = "#fdf2f8";
      ctx.fill();
      ctx.fillStyle = "#9d174d";
      ctx.font = "800 12px system-ui, sans-serif";
      ctx.fillText("🔒 Zero Cost / Profit Shown", px + 16, py + 284);
      ctx.fillStyle = "#475569";
      ctx.font = "600 11px system-ui, sans-serif";
      ctx.fillText("Only items, GST, prev & new balance visible.", px + 16, py + 304);
      break;
    }

    case "owner_orders": {
      drawCard(ctx, rx, ry, 580, 420, "#ffffff", "#e2e8f0", 28);
      ctx.fillStyle = "#0f172a";
      ctx.font = "800 22px system-ui, sans-serif";
      ctx.fillText("Owner Orders Desk (Live)", rx + 28, ry + 44);
      drawPill(ctx, rx + 332, ry + 20, "+ New Phone / Walk-in", "#0f766e", "#ffffff", 14, 12);

      const cards = [
        ["ORD-0042 · Ramesh", "QR ORDER", "UPI · PROOF SENT", "₹630", "#0284c7", "#e0f2fe"],
        ["ORD-0043 · Kavitha", "PHONE ORDER", "CASH · ACCEPTED", "₹480", "#0d9488", "#ccfbf1"],
        ["ORD-0044 · Mahesh", "WALK-IN", "PAY LATER · LEDGER", "₹1,250", "#7c3aed", "#ede9fe"],
      ] as const;

      cards.forEach(([nm, src, st, amt, col, bg], i) => {
        const cy = ry + 78 + i * 102;
        rr(ctx, rx + 28, cy, 524, 88, 18);
        ctx.fillStyle = "#f8fafc";
        ctx.fill();
        ctx.strokeStyle = i === 0 ? col : "#e2e8f0";
        ctx.lineWidth = i === 0 ? 2 : 1.2;
        ctx.stroke();

        ctx.fillStyle = "#0f172a";
        ctx.font = "800 16px system-ui, sans-serif";
        ctx.fillText(nm, rx + 46, cy + 32);
        drawPill(ctx, rx + 46, cy + 46, src, bg, col, 10, 10);
        drawPill(ctx, rx + 168, cy + 46, st, "#f1f5f9", "#334155", 10, 10);

        ctx.fillStyle = "#0f172a";
        ctx.font = "900 20px system-ui, sans-serif";
        ctx.fillText(amt, rx + 455, cy + 42);
        if (i === 0) {
          ctx.fillStyle = "#0284c7";
          ctx.font = "700 12px system-ui, sans-serif";
          ctx.fillText("View Screenshot →", rx + 412, cy + 68);
        }
      });
      drawTapRipple(ctx, rx + 450, ry + 36, localT, "#38bdf8");
      break;
    }

    case "dual_bills": {
      // Left: Customer Bill (Shareable)
      drawCard(ctx, rx - 4, ry + 12, 282, 396, "#ffffff", "#0d9488", 22);
      drawPill(ctx, rx + 16, ry + 32, "CUSTOMER BILL (SHARE)", "#0f766e", "#fff", 12, 10);
      ctx.fillStyle = "#0f172a";
      ctx.font = "800 17px system-ui, sans-serif";
      ctx.fillText("BILL-00142 · Ramesh", rx + 16, ry + 84);
      ctx.fillStyle = "#475569";
      ctx.font = "600 13px system-ui, sans-serif";
      ctx.fillText("Items + GST Total:   ₹630.00", rx + 16, ry + 132);
      ctx.fillText("Previous Balance:    ₹450.00", rx + 16, ry + 162);
      ctx.fillStyle = "#0f766e";
      ctx.font = "800 16px system-ui, sans-serif";
      ctx.fillText("New Balance:       ₹1,080.00", rx + 16, ry + 202);
      rr(ctx, rx + 16, ry + 238, 242, 62, 14);
      ctx.fillStyle = "#f0fdfa";
      ctx.fill();
      ctx.fillStyle = "#115e59";
      ctx.font = "700 12px system-ui, sans-serif";
      ctx.fillText("✓ No cost/profit shown", rx + 30, ry + 266);
      ctx.fillText("✓ Share on WhatsApp / Print", rx + 30, ry + 286);
      ctx.fillStyle = "#64748b";
      ctx.font = "600 11px system-ui, sans-serif";
      ctx.fillText("Stock auto-deducted · Zero double count", rx + 16, ry + 372);

      // Right: Owner Profit Bill (Private)
      drawCard(ctx, rx + 298, ry + 12, 282, 396, "#0f172a", "#f59e0b", 22);
      drawPill(ctx, rx + 318, ry + 32, "OWNER PROFIT (PRIVATE)", "#f59e0b", "#0f172a", 12, 10);
      ctx.fillStyle = "#ffffff";
      ctx.font = "800 17px system-ui, sans-serif";
      ctx.fillText("Net Profit Breakdown", rx + 318, ry + 84);
      ctx.fillStyle = "#cbd5e1";
      ctx.font = "600 13px system-ui, sans-serif";
      ctx.fillText("Revenue (excl GST):  ₹600.00", rx + 318, ry + 132);
      ctx.fillText("Total Cost Price:    ₹465.00", rx + 318, ry + 162);
      ctx.fillStyle = "#34d399";
      ctx.font = "900 22px system-ui, sans-serif";
      ctx.fillText("+₹135.00 Profit", rx + 318, ry + 210);
      rr(ctx, rx + 318, ry + 238, 242, 62, 14);
      ctx.fillStyle = "rgba(16,185,129,0.16)";
      ctx.fill();
      ctx.fillStyle = "#6ee7b7";
      ctx.font = "700 12px system-ui, sans-serif";
      ctx.fillText("Margin: 22.5% · Auto-saved", rx + 332, ry + 266);
      ctx.fillText("Ledger updated atomically!", rx + 332, ry + 286);
      ctx.fillStyle = "#94a3b8";
      ctx.font = "600 11px system-ui, sans-serif";
      ctx.fillText("Never visible to customer or public", rx + 318, ry + 372);
      break;
    }

    case "udhaar_reports": {
      drawCard(ctx, rx, ry, 580, 420, "#042f2e", "rgba(94,234,212,0.3)", 28);
      ctx.fillStyle = "#5eead4";
      ctx.font = "800 12px system-ui, sans-serif";
      ctx.fillText("LIVE TOTAL PRESENT BALANCE DUE (ALL CUSTOMERS)", rx + 28, ry + 42);
      ctx.fillStyle = "#ffffff";
      ctx.font = "900 38px system-ui, sans-serif";
      ctx.fillText("₹18,450.00", rx + 28, ry + 86);
      drawPill(ctx, rx + 390, ry + 46, "LIVE SYNC ●", "#10b981", "#ffffff", 14, 11);

      const rows = [
        ["Ramesh (@ramesh_9845)", "12 bills · Last 2m ago", "₹1,080 DUE", "#fda4af"],
        ["Kavitha (@kavitha_4321)", "8 bills · Paid UPI", "₹0 SETTLED", "#6ee7b7"],
        ["Mahesh (@mahesh_7782)", "5 orders · Phone order", "₹2,400 DUE", "#fda4af"],
      ];
      rows.forEach(([nm, sub, bal, col], i) => {
        const by = ry + 122 + i * 64;
        rr(ctx, rx + 28, by, 524, 54, 14);
        ctx.fillStyle = "rgba(255,255,255,0.08)";
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.font = "700 14px system-ui, sans-serif";
        ctx.fillText(nm, rx + 44, by + 24);
        ctx.fillStyle = "#99f6e4";
        ctx.font = "600 11px system-ui, sans-serif";
        ctx.fillText(sub, rx + 44, by + 42);
        ctx.fillStyle = col;
        ctx.font = "800 14px system-ui, sans-serif";
        ctx.fillText(bal, rx + 430, by + 32);
      });

      rr(ctx, rx + 28, ry + 328, 524, 68, 16);
      ctx.fillStyle = "rgba(245,158,11,0.18)";
      ctx.fill();
      ctx.fillStyle = "#fde68a";
      ctx.font = "800 14px system-ui, sans-serif";
      ctx.fillText("📊 Reports: Date Filters · Per-Customer Profit · Stock Log", rx + 44, ry + 356);
      ctx.fillStyle = "#f8fafc";
      ctx.font = "600 12px system-ui, sans-serif";
      ctx.fillText("⚠ Loss Alert flags under-priced bills · 1-tap Refer on WhatsApp!", rx + 44, ry + 378);
      break;
    }

    case "themes_cta": {
      drawCard(ctx, rx, ry, 580, 420, "rgba(15,23,42,0.82)", "rgba(192,132,252,0.4)", 28);
      ctx.fillStyle = "#e9d5ff";
      ctx.font = "800 14px system-ui, sans-serif";
      ctx.fillText("✨ TOP 10 3D ANIMATED BACKGROUNDS", rx + 30, ry + 42);

      const swatches = [
        ["Liquid Silk 3D", ["#0d9488", "#4f46e5"]],
        ["Aurora Borealis", ["#10b981", "#8b5cf6"]],
        ["Liquid Chrome", ["#0ea5e9", "#e879f9"]],
        ["Cosmic Galaxy", ["#7c3aed", "#0284c7"]],
        ["Holo Horizon", ["#f43f5e", "#a855f7"]],
        ["Royal Saffron", ["#f97316", "#facc15"]],
      ] as const;

      swatches.forEach(([nm, [c1, c2]], i) => {
        const col = i % 3;
        const row = Math.floor(i / 3);
        const sx = rx + 30 + col * 176;
        const sy = ry + 66 + row * 86;
        const g = ctx.createLinearGradient(sx, sy, sx + 162, sy + 72);
        g.addColorStop(0, c1);
        g.addColorStop(1, c2);
        rr(ctx, sx, sy, 162, 72, 16);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.font = "800 13px system-ui, sans-serif";
        ctx.fillText(nm, sx + 14, sy + 52);
      });

      rr(ctx, rx + 30, ry + 266, 520, 120, 20);
      ctx.fillStyle = "rgba(255,255,255,0.1)";
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "900 24px system-ui, sans-serif";
      ctx.fillText("Start Free Today · ₹299/month", rx + 115, ry + 312);
      ctx.fillStyle = "#5eead4";
      ctx.font = "700 16px system-ui, sans-serif";
      ctx.fillText("kiranamitra-omega.vercel.app/login?mode=signup", rx + 96, ry + 350);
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
  overallProgress: number
) {
  const chapter = DEMO_CHAPTERS[chapterIdx];

  // Animated dark aurora studio backdrop
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#020617");
  bg.addColorStop(0.55, "#081c28");
  bg.addColorStop(1, "#0f172a");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Flowing glow blobs
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const g1 = ctx.createRadialGradient(
    W * (0.2 + Math.sin(globalT * 0.28) * 0.08),
    H * (0.25 + Math.cos(globalT * 0.22) * 0.08),
    20,
    W * 0.25,
    H * 0.3,
    460
  );
  g1.addColorStop(0, chapter.accentSoft);
  g1.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, W, H);

  const g2 = ctx.createRadialGradient(
    W * (0.82 + Math.cos(globalT * 0.24) * 0.06),
    H * 0.72,
    20,
    W * 0.8,
    H * 0.7,
    480
  );
  g2.addColorStop(0, "rgba(99,102,241,0.18)");
  g2.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  // Top Header Bar
  ctx.fillStyle = "#5eead4";
  ctx.font = "800 18px system-ui, -apple-system, sans-serif";
  ctx.fillText("KIRANAMITRA", 56, 52);
  ctx.fillStyle = "#64748b";
  ctx.font = "600 13px system-ui, -apple-system, sans-serif";
  ctx.fillText("Complete Owner & Customer Demo", 206, 51);

  const audColor =
    chapter.audience === "CUSTOMER"
      ? "#ec4899"
      : chapter.audience === "OWNER"
      ? "#14b8a6"
      : "#a855f7";
  drawPill(
    ctx,
    W - 260,
    28,
    `STEP ${chapter.number} / ${DEMO_CHAPTERS.length} · ${chapter.audience}`,
    audColor,
    "#ffffff",
    16,
    12
  );

  // Left Copy Column
  const enter = easeOut(localT / 0.55);
  ctx.save();
  ctx.globalAlpha = enter;
  const tx = 56;
  const ty = 132 + (1 - enter) * 18;

  drawPill(ctx, tx, ty, chapter.audience === "CUSTOMER" ? "CUSTOMER SIDE" : chapter.audience === "OWNER" ? "OWNER SIDE" : "OVERVIEW", "rgba(255,255,255,0.12)", "#e2e8f0", 14, 12);

  ctx.fillStyle = "#ffffff";
  ctx.font = "900 40px system-ui, -apple-system, sans-serif";
  drawWrapText(ctx, chapter.title, tx, ty + 82, 520, 48);

  ctx.fillStyle = "#5eead4";
  ctx.font = "700 19px system-ui, -apple-system, sans-serif";
  drawWrapText(ctx, chapter.tagline, tx, ty + 196, 520, 26);

  chapter.highlights.forEach((hl, idx) => {
    const hy = ty + 258 + idx * 46;
    const hEnter = easeOut((localT - 0.15 - idx * 0.12) / 0.4);
    ctx.save();
    ctx.globalAlpha = enter * hEnter;
    ctx.fillStyle = chapter.accent;
    ctx.beginPath();
    ctx.arc(tx + 10, hy - 5, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "600 18px system-ui, -apple-system, sans-serif";
    ctx.fillText(hl, tx + 28, hy + 1);
    ctx.restore();
  });
  ctx.restore();

  // Right Animated Scene
  drawScene(ctx, chapter, localT, globalT);

  // Bottom Subtitle Bar (baked right into downloaded video!)
  rr(ctx, 48, H - 96, W - 96, 68, 18);
  ctx.fillStyle = "rgba(2, 6, 23, 0.78)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.14)";
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = "#f1f5f9";
  ctx.font = "600 16px system-ui, -apple-system, sans-serif";
  drawWrapText(ctx, chapter.narration, 70, H - 66, W - 140, 22);

  // Bottom Timeline Progress Bar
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
  const [chapterIdx, setChapterIdx] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<1 | 1.25 | 1.5>(1);
  const [voiceOn, setVoiceOn] = useState(false);
  const [localTime, setLocalTime] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportMsg, setExportMsg] = useState<string | null>(null);

  const chapterIdxRef = useRef(0);
  const localTimeRef = useRef(0);
  const playingRef = useRef(true);
  const speedRef = useRef(1);
  const voiceRef = useRef(false);
  const exportingRef = useRef(false);
  const globalTRef = useRef(0);

  chapterIdxRef.current = chapterIdx;
  playingRef.current = playing;
  speedRef.current = speed;
  voiceRef.current = voiceOn;
  exportingRef.current = exporting;

  const speakChapter = useCallback((idx: number) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    if (!voiceRef.current) return;
    const ch = DEMO_CHAPTERS[idx];
    const utter = new SpeechSynthesisUtterance(`${ch.title}. ${ch.narration}`);
    utter.lang = "en-IN";
    utter.rate = Math.min(1.4, speedRef.current * 0.96);
    window.speechSynthesis.speak(utter);
  }, []);

  useEffect(() => {
    if (voiceOn && playing && !exporting) {
      speakChapter(chapterIdx);
    } else if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [chapterIdx, voiceOn, playing, exporting, speakChapter]);

  // Main 60fps canvas animation loop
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
        overall
      );

      uiTick += dt;
      if (uiTick > 0.2) {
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

  // Real HD 1280x720 WebM Video Exporter using browser MediaRecorder
  async function handleDownloadVideo() {
    const canvas = canvasRef.current;
    if (!canvas || exporting) return;
    if (typeof MediaRecorder === "undefined" || !("captureStream" in canvas)) {
      setExportMsg("Video download works in Chrome or Edge on desktop/Android. Please open this page in Chrome!");
      return;
    }

    setExportMsg(null);
    setExporting(true);
    setPlaying(false);
    setExportProgress(0);
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }

    try {
      const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
        ? "video/webm;codecs=vp9"
        : "video/webm";
      const stream = canvas.captureStream(30);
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

      // Render crisp 6-sec per chapter export (~72 sec full HD video, takes ~35s? real-time paced!)
      const perChapterSec = 6;
      const fps = 24;
      const totalFrames = DEMO_CHAPTERS.length * perChapterSec * fps;
      let frameNo = 0;

      for (let ci = 0; ci < DEMO_CHAPTERS.length; ci++) {
        chapterIdxRef.current = ci;
        setChapterIdx(ci);
        const framesInCh = perChapterSec * fps;
        for (let f = 0; f < framesInCh; f++) {
          const lt = (f / fps) * (DEMO_CHAPTERS[ci].durationSec / perChapterSec);
          const overall = frameNo / totalFrames;
          renderVideoFrame(ctx, ci, lt, frameNo / fps, overall);
          frameNo++;
          if (f % 6 === 0) {
            setExportProgress(Math.round(overall * 100));
            // Yield so MediaRecorder encodes every frame cleanly
            await new Promise((r) => setTimeout(r, 40));
          }
        }
      }

      recorder.stop();
      const blob = await donePromise;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "KiranaMitra-Full-Demo.webm";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      setExportProgress(100);
      setExportMsg("Downloaded KiranaMitra-Full-Demo.webm! Ready to share on WhatsApp, YouTube, or Instagram.");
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
    `Watch the complete KiranaMitra Demo Video (Owner + Customer side — billing, QR orders, dual bills, Udhaar 360° & 3D themes):\n${shareUrl}`
  )}`;

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 border-b border-white/10 bg-slate-950/90 backdrop-blur px-4 py-3 pt-safe">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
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
              <p className="truncate text-sm font-extrabold">KiranaMitra Demo Video Studio</p>
              <p className="text-[11px] text-teal-300">12 Chapters · Owner + Customer Walkthrough</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={waShareHref}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-500"
            >
              <MessageCircle className="h-3.5 w-3.5" /> Share Demo
            </a>
            <Link
              href="/login?mode=signup"
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-teal-500"
            >
              Start Free
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 space-y-6">
        {/* Video Cinema Player */}
        <div ref={containerRef} className="rounded-3xl border border-white/15 bg-slate-900 overflow-hidden shadow-2xl">
          <div className="relative aspect-video w-full bg-slate-950">
            <canvas ref={canvasRef} width={W} height={H} className="h-full w-full block" />
            {exporting && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/75 backdrop-blur-xs gap-3 p-6 text-center">
                <Sparkles className="h-8 w-8 text-teal-400 animate-spin" />
                <p className="text-lg font-extrabold">
                  Recording HD Video… {exportProgress}%
                </p>
                <p className="text-xs text-slate-300 max-w-sm">
                  Keep this tab open while all 12 chapters render into{" "}
                  <strong>KiranaMitra-Full-Demo.webm</strong>.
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

          {/* Player Controls */}
          <div className="border-t border-white/10 bg-slate-900 p-3.5 sm:px-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => jumpTo(chapterIdx - 1)}
                disabled={exporting}
                className="rounded-xl bg-white/10 p-2 hover:bg-white/20 cursor-pointer"
                title="Previous chapter"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setPlaying((v) => !v)}
                disabled={exporting}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-xs font-extrabold hover:bg-teal-500 cursor-pointer min-w-[92px] justify-center"
              >
                {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                {playing ? "Pause" : "Play"}
              </button>
              <button
                type="button"
                onClick={() => jumpTo(chapterIdx + 1)}
                disabled={exporting}
                className="rounded-xl bg-white/10 p-2 hover:bg-white/20 cursor-pointer"
                title="Next chapter"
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
                title="Restart demo"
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
                  voiceOn ? "bg-amber-500 text-slate-950" : "bg-white/10 text-slate-200 hover:bg-white/20"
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
                {exporting ? `Exporting ${exportProgress}%` : "Download HD Video"}
              </button>
            </div>
          </div>
        </div>

        {exportMsg && (
          <div className="rounded-2xl border border-teal-400/30 bg-teal-950/60 px-4 py-3 text-xs font-bold text-teal-200">
            {exportMsg}
          </div>
        )}

        {/* Share CTA Strip */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 p-4">
          <div>
            <p className="text-sm font-extrabold">Share this interactive demo with shop owners</p>
            <p className="text-xs text-slate-400">
              Works instantly on any phone — no large file download needed. Link: <code>{shareUrl}</code>
            </p>
          </div>
          <div className="flex gap-2 shrink-0">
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

        {/* 12 Chapter Jump Cards / Full Written Guide */}
        <section className="space-y-3">
          <h2 className="text-base font-extrabold text-white">
            All 12 Chapters — Tap any step to jump straight there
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
                  className={`rounded-2xl border p-4 text-left transition cursor-pointer ${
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
                  <p className="mt-1.5 text-sm font-extrabold text-white">{c.title}</p>
                  <p className="mt-1 text-xs text-slate-300 leading-relaxed">{c.narration}</p>
                </button>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
