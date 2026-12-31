"use client";

import React, { useEffect, useRef } from "react";
import { getShopTheme, type Animation3DType } from "@/lib/themes";

interface Animated3DBackgroundProps {
  preset?: string | null;
  customBgUrl?: string | null;
  /** When true, mounts relative inside a card preview instead of fixed full-screen */
  contained?: boolean;
  /** If false, draws one crisp static frame (useful for idle preview swatches) */
  animate?: boolean;
  className?: string;
}

interface Star {
  x: number;
  y: number;
  z: number;
  hue: number;
}

interface Node3D {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  phase: number;
}

interface Sphere3D {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  hue: number;
  phase: number;
}

function drawFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  type: Animation3DType,
  px: number,
  py: number,
  state: { stars: Star[]; nodes: Node3D[]; spheres: Sphere3D[]; bokeh: Sphere3D[] },
  compact: boolean
) {
  ctx.clearRect(0, 0, w, h);

  switch (type) {
    case "silk_waves": {
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, "#04111c");
      bg.addColorStop(0.5, "#082233");
      bg.addColorStop(1, "#0f1530");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const ribbons = compact ? 5 : 7;
      for (let r = 0; r < ribbons; r++) {
        const progress = r / (ribbons - 1);
        const baseY = h * (0.2 + progress * 0.65);
        const grad = ctx.createLinearGradient(0, baseY - h * 0.25, w, baseY + h * 0.25);
        const hue = 168 + r * 14 + Math.sin(t * 0.5 + r) * 10;
        grad.addColorStop(0, `hsla(${hue}, 82%, 52%, 0.08)`);
        grad.addColorStop(0.45, `hsla(${hue + 24}, 88%, 62%, ${0.22 + (1 - progress) * 0.1})`);
        grad.addColorStop(1, `hsla(${hue + 52}, 84%, 58%, 0.06)`);

        ctx.beginPath();
        ctx.moveTo(0, h);
        const steps = compact ? 18 : 34;
        for (let i = 0; i <= steps; i++) {
          const x = (i / steps) * w;
          const nx = i / steps;
          const wave =
            Math.sin(nx * 4.2 + t * (0.65 + r * 0.08) + r * 0.9 + px * 0.8) * (h * 0.09) +
            Math.cos(nx * 7.5 - t * 0.4 + r * 1.4) * (h * 0.035) +
            (py - 0.5) * h * 0.06 * (progress - 0.5);
          ctx.lineTo(x, baseY + wave);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();

        // Luminous silk crest line
        ctx.beginPath();
        for (let i = 0; i <= steps; i++) {
          const x = (i / steps) * w;
          const nx = i / steps;
          const wave =
            Math.sin(nx * 4.2 + t * (0.65 + r * 0.08) + r * 0.9 + px * 0.8) * (h * 0.09) +
            Math.cos(nx * 7.5 - t * 0.4 + r * 1.4) * (h * 0.035) +
            (py - 0.5) * h * 0.06 * (progress - 0.5);
          if (i === 0) ctx.moveTo(x, baseY + wave);
          else ctx.lineTo(x, baseY + wave);
        }
        ctx.strokeStyle = `hsla(${hue + 20}, 95%, 78%, 0.28)`;
        ctx.lineWidth = compact ? 1 : 1.4;
        ctx.stroke();
      }
      break;
    }

    case "aurora_borealis": {
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, "#020612");
      bg.addColorStop(0.55, "#051926");
      bg.addColorStop(1, "#090d1f");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const curtains = compact ? 3 : 5;
      for (let i = 0; i < curtains; i++) {
        const cx = w * (0.15 + (i / Math.max(1, curtains - 1)) * 0.7) + Math.sin(t * 0.45 + i * 1.6) * w * 0.14 + (px - 0.5) * w * 0.08;
        const cy = h * (0.35 + Math.cos(t * 0.35 + i * 2.1) * 0.14);
        const rx = Math.max(w, h) * (0.32 + Math.sin(t * 0.6 + i) * 0.06);
        const g = ctx.createRadialGradient(cx, cy, rx * 0.04, cx, cy, rx);
        const hues = [158, 186, 265, 145, 295];
        const hue = hues[i % hues.length] + Math.sin(t * 0.3 + i) * 14;
        g.addColorStop(0, `hsla(${hue}, 92%, 62%, 0.36)`);
        g.addColorStop(0.45, `hsla(${hue + 25}, 86%, 50%, 0.14)`);
        g.addColorStop(1, "hsla(220, 90%, 20%, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx * 0.58, rx * 1.15, Math.sin(t * 0.25 + i) * 0.32, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Subtle twinkling stars
      const sCount = compact ? 18 : 45;
      for (let i = 0; i < sCount; i++) {
        const sx = ((i * 197.3) % 100) * 0.01 * w;
        const sy = ((i * 83.7) % 62) * 0.01 * h;
        const alpha = 0.25 + 0.55 * Math.abs(Math.sin(t * 1.2 + i * 2.3));
        ctx.fillStyle = `rgba(255,255,255,${alpha})`;
        ctx.beginPath();
        ctx.arc(sx, sy, i % 3 === 0 ? 1.4 : 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case "liquid_chrome": {
      ctx.fillStyle = "#080d18";
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const blobs = compact ? 4 : 6;
      for (let i = 0; i < blobs; i++) {
        const ang = t * (0.4 + i * 0.07) + i * ((Math.PI * 2) / blobs);
        const bx = w * 0.5 + Math.cos(ang) * w * 0.28 + (px - 0.5) * w * 0.12;
        const by = h * 0.5 + Math.sin(ang * 1.3 + i) * h * 0.26 + (py - 0.5) * h * 0.12;
        const br = Math.min(w, h) * (0.34 + 0.09 * Math.sin(t * 0.9 + i * 1.7));
        const g = ctx.createRadialGradient(bx - br * 0.28, by - br * 0.28, br * 0.06, bx, by, br);
        const hue = (195 + i * 32 + t * 18) % 360;
        g.addColorStop(0, `hsla(${hue}, 30%, 96%, 0.58)`);
        g.addColorStop(0.28, `hsla(${hue}, 82%, 68%, 0.34)`);
        g.addColorStop(0.68, `hsla(${(hue + 55) % 360}, 78%, 46%, 0.18)`);
        g.addColorStop(1, "rgba(8, 13, 24, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      break;
    }

    case "cosmic_galaxy": {
      ctx.fillStyle = "#03040c";
      ctx.fillRect(0, 0, w, h);

      // Rotating nebula haze
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const neb1 = ctx.createRadialGradient(
        w * (0.45 + Math.sin(t * 0.2) * 0.08),
        h * 0.48,
        10,
        w * 0.5,
        h * 0.5,
        Math.max(w, h) * 0.58
      );
      neb1.addColorStop(0, "rgba(139, 92, 246, 0.30)");
      neb1.addColorStop(0.45, "rgba(14, 165, 233, 0.14)");
      neb1.addColorStop(1, "rgba(3, 4, 12, 0)");
      ctx.fillStyle = neb1;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();

      const cx = w * 0.5 + (px - 0.5) * w * 0.12;
      const cy = h * 0.5 + (py - 0.5) * h * 0.12;
      const fov = Math.min(w, h) * 0.85;
      for (const s of state.stars) {
        const sx = cx + (s.x / s.z) * fov;
        const sy = cy + (s.y / s.z) * fov;
        if (sx < -10 || sx > w + 10 || sy < -10 || sy > h + 10) continue;
        const depth = 1 - s.z;
        const rad = Math.max(0.5, depth * (compact ? 2.1 : 3.2));
        const prevZ = Math.min(1, s.z + 0.04);
        const px2 = cx + (s.x / prevZ) * fov;
        const py2 = cy + (s.y / prevZ) * fov;
        ctx.strokeStyle = `hsla(${s.hue}, 90%, 88%, ${depth * 0.7})`;
        ctx.lineWidth = rad * 0.7;
        ctx.beginPath();
        ctx.moveTo(px2, py2);
        ctx.lineTo(sx, sy);
        ctx.stroke();

        ctx.fillStyle = `hsla(${s.hue}, 95%, 94%, ${0.35 + depth * 0.65})`;
        ctx.beginPath();
        ctx.arc(sx, sy, rad * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case "neural_net": {
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, "#030b17");
      bg.addColorStop(0.55, "#08182e");
      bg.addColorStop(1, "#051120");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const maxDist = Math.min(w, h) * (compact ? 0.36 : 0.24);
      const nodes = state.nodes;
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        const ax = a.x * w;
        const ay = a.y * h;
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const bx = b.x * w;
          const by = b.y * h;
          const dx = ax - bx;
          const dy = ay - by;
          const d = Math.hypot(dx, dy);
          if (d < maxDist) {
            const alpha = (1 - d / maxDist) * 0.48;
            ctx.strokeStyle = `rgba(45, 212, 191, ${alpha})`;
            ctx.lineWidth = compact ? 0.7 : 1.05;
            ctx.beginPath();
            ctx.moveTo(ax, ay);
            ctx.lineTo(bx, by);
            ctx.stroke();
          }
        }
        // Subtle glow toward pointer
        const pd = Math.hypot(ax - px * w, ay - py * h);
        if (!compact && pd < maxDist * 1.15) {
          ctx.strokeStyle = `rgba(96, 165, 250, ${(1 - pd / (maxDist * 1.15)) * 0.5})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(px * w, py * h);
          ctx.stroke();
        }
      }
      for (const n of nodes) {
        const nx = n.x * w;
        const ny = n.y * h;
        const pulse = 0.75 + 0.35 * Math.sin(t * 2.2 + n.phase);
        ctx.fillStyle = `rgba(94, 234, 212, ${0.55 + pulse * 0.35})`;
        ctx.beginPath();
        ctx.arc(nx, ny, n.r * pulse * (compact ? 0.8 : 1.1), 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case "cyber_grid": {
      const horizonY = h * 0.46;
      const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
      sky.addColorStop(0, "#090414");
      sky.addColorStop(0.65, "#1f0b38");
      sky.addColorStop(1, "#4c134e");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, horizonY + 2);

      // Glowing retro horizon sun
      const sunR = Math.min(w, h) * 0.19;
      const sunX = w * 0.5 + (px - 0.5) * w * 0.06;
      const sunG = ctx.createLinearGradient(sunX, horizonY - sunR, sunX, horizonY + sunR * 0.4);
      sunG.addColorStop(0, "#fde047");
      sunG.addColorStop(0.55, "#fb7185");
      sunG.addColorStop(1, "#a855f7");
      ctx.save();
      ctx.shadowColor = "#f43f5e";
      ctx.shadowBlur = compact ? 14 : 36;
      ctx.fillStyle = sunG;
      ctx.beginPath();
      ctx.arc(sunX, horizonY - sunR * 0.12, sunR, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Floor base
      const floor = ctx.createLinearGradient(0, horizonY, 0, h);
      floor.addColorStop(0, "#2d0b44");
      floor.addColorStop(1, "#07030f");
      ctx.fillStyle = floor;
      ctx.fillRect(0, horizonY, w, h - horizonY);

      // Perspective vertical lines
      ctx.strokeStyle = "rgba(232, 121, 249, 0.48)";
      ctx.lineWidth = compact ? 0.8 : 1.15;
      const vLines = compact ? 10 : 18;
      for (let i = -vLines / 2; i <= vLines / 2; i++) {
        ctx.beginPath();
        ctx.moveTo(sunX + i * (w * 0.015), horizonY);
        ctx.lineTo(sunX + i * (w * 0.22), h);
        ctx.stroke();
      }
      // Receding animated horizontal lines
      const hLines = compact ? 8 : 14;
      const offset = (t * 0.65) % 1;
      for (let i = 0; i < hLines; i++) {
        const p = (i + offset) / hLines;
        const y = horizonY + Math.pow(p, 2.2) * (h - horizonY);
        ctx.strokeStyle = `rgba(56, 189, 248, ${0.15 + p * 0.58})`;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      break;
    }

    case "prism_beams": {
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, "#070a18");
      bg.addColorStop(0.5, "#0f1535");
      bg.addColorStop(1, "#071c26");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const beams = compact ? 4 : 7;
      for (let i = 0; i < beams; i++) {
        const shift = Math.sin(t * 0.42 + i * 1.15) * w * 0.1 + (px - 0.5) * w * 0.1;
        const x = (i / (beams - 1)) * w * 1.15 - w * 0.08 + shift;
        const bw = w * (compact ? 0.18 : 0.11);
        const hue = 185 + i * 24 + Math.sin(t * 0.35 + i) * 18;
        const g = ctx.createLinearGradient(x - bw, 0, x + bw, h);
        g.addColorStop(0, `hsla(${hue}, 90%, 66%, 0.02)`);
        g.addColorStop(0.45, `hsla(${hue}, 95%, 68%, 0.24)`);
        g.addColorStop(0.6, `hsla(${hue + 40}, 92%, 62%, 0.16)`);
        g.addColorStop(1, `hsla(${hue + 60}, 90%, 50%, 0.02)`);

        ctx.save();
        ctx.translate(x, h * 0.5);
        ctx.rotate(-0.42 + Math.sin(t * 0.2 + i) * 0.05);
        ctx.fillStyle = g;
        ctx.fillRect(-bw, -h * 1.1, bw * 2, h * 2.2);
        ctx.restore();
      }
      ctx.restore();
      break;
    }

    case "ocean_caustics": {
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, "#022038");
      bg.addColorStop(0.55, "#053b5e");
      bg.addColorStop(1, "#021626");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const layers = compact ? 5 : 9;
      for (let l = 0; l < layers; l++) {
        const p = l / (layers - 1);
        const yBase = h * (0.22 + p * 0.72);
        ctx.beginPath();
        ctx.moveTo(0, h);
        const steps = compact ? 20 : 38;
        for (let i = 0; i <= steps; i++) {
          const nx = i / steps;
          const x = nx * w;
          const y =
            yBase +
            Math.sin(nx * 6 + t * (0.9 + l * 0.11) + l * 0.75 + px * 1.2) * (h * 0.045) +
            Math.cos(nx * 11 - t * 0.7 + l * 1.2) * (h * 0.022);
          ctx.lineTo(x, y);
        }
        ctx.lineTo(w, h);
        ctx.closePath();

        const alpha = 0.22 + p * 0.42;
        const hue = 192 - p * 16;
        const light = 46 - p * 28;
        ctx.fillStyle = `hsla(${hue}, 82%, ${light}%, ${alpha})`;
        ctx.fill();

        ctx.strokeStyle = `hsla(185, 95%, 82%, ${0.28 - p * 0.16})`;
        ctx.lineWidth = compact ? 0.9 : 1.3;
        ctx.stroke();
      }
      break;
    }

    case "floating_spheres": {
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, "#f8fafc");
      bg.addColorStop(0.5, "#eef6ff");
      bg.addColorStop(1, "#f0fdfa");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      for (const sp of state.spheres) {
        const sx =
          ((sp.x + Math.sin(t * sp.vx + sp.phase) * 0.06 + (px - 0.5) * 0.03 + 1) % 1) * w;
        const sy =
          ((sp.y + Math.cos(t * sp.vy + sp.phase) * 0.07 + (py - 0.5) * 0.03 + 1) % 1) * h;
        const sr = sp.r * Math.min(w, h);

        const g = ctx.createRadialGradient(
          sx - sr * 0.3,
          sy - sr * 0.3,
          sr * 0.08,
          sx,
          sy,
          sr
        );
        g.addColorStop(0, "rgba(255, 255, 255, 0.92)");
        g.addColorStop(0.42, `hsla(${sp.hue}, 82%, 74%, 0.45)`);
        g.addColorStop(0.82, `hsla(${sp.hue + 28}, 78%, 60%, 0.24)`);
        g.addColorStop(1, `hsla(${sp.hue + 40}, 70%, 55%, 0.04)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case "saffron_lotus": {
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, "#fff7ed");
      bg.addColorStop(0.52, "#fefce8");
      bg.addColorStop(1, "#fff1f2");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Soft warm golden silk waves
      for (let r = 0; r < 4; r++) {
        const baseY = h * (0.38 + r * 0.16);
        ctx.beginPath();
        ctx.moveTo(0, h);
        const steps = compact ? 16 : 30;
        for (let i = 0; i <= steps; i++) {
          const nx = i / steps;
          const x = nx * w;
          const y =
            baseY + Math.sin(nx * 3.8 + t * (0.55 + r * 0.1) + r * 1.1) * (h * 0.055);
          ctx.lineTo(x, y);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fillStyle =
          r % 2 === 0
            ? `rgba(251, 146, 60, ${0.09 + r * 0.025})`
            : `rgba(250, 204, 21, ${0.11 + r * 0.02})`;
        ctx.fill();
      }

      // Floating golden dust bokeh particles
      for (const b of state.bokeh) {
        const bx = ((b.x + Math.sin(t * b.vx + b.phase) * 0.04 + 1) % 1) * w;
        const by = ((b.y - ((t * 0.025 * (0.6 + b.vy)) % 1) + 2) % 1) * h;
        const br = b.r * Math.min(w, h);
        const g = ctx.createRadialGradient(bx, by, 1, bx, by, br);
        g.addColorStop(0, "rgba(255, 251, 235, 0.85)");
        g.addColorStop(0.5, `hsla(${b.hue}, 92%, 58%, 0.30)`);
        g.addColorStop(1, "rgba(245, 158, 11, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
  }
}

export function Animated3DBackground({
  preset,
  customBgUrl,
  contained = false,
  animate = true,
  className = "",
}: Animated3DBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef({ x: 0.5, y: 0.5 });
  const hasCustomImage = Boolean(customBgUrl && /^https?:\/\//i.test(customBgUrl.trim()));
  const theme = getShopTheme(preset);

  useEffect(() => {
    if (hasCustomImage) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const shouldAnimate = animate && !prefersReduced;

    // Seed deterministic-feel particle pools
    const starCount = contained ? 38 : 110;
    const nodeCount = contained ? 16 : 42;
    const stars: Star[] = Array.from({ length: starCount }, (_, i) => ({
      x: (Math.random() - 0.5) * 1.9,
      y: (Math.random() - 0.5) * 1.9,
      z: 0.1 + Math.random() * 0.9,
      hue: i % 3 === 0 ? 268 : i % 3 === 1 ? 196 : 220,
    }));
    const nodes: Node3D[] = Array.from({ length: nodeCount }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      vx: (Math.random() - 0.5) * 0.04,
      vy: (Math.random() - 0.5) * 0.04,
      r: 1.8 + Math.random() * 2.4,
      phase: i * 0.7,
    }));
    const spheres: Sphere3D[] = Array.from({ length: contained ? 5 : 8 }, (_, i) => ({
      x: 0.1 + ((i * 0.19) % 0.85),
      y: 0.12 + ((i * 0.27) % 0.82),
      r: contained ? 0.18 + (i % 3) * 0.06 : 0.11 + (i % 4) * 0.045,
      vx: 0.25 + (i % 3) * 0.12,
      vy: 0.2 + (i % 4) * 0.1,
      hue: [168, 224, 326, 198, 260, 42, 155, 212][i % 8],
      phase: i * 1.3,
    }));
    const bokeh: Sphere3D[] = Array.from({ length: contained ? 10 : 24 }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.03 + Math.random() * (contained ? 0.09 : 0.055),
      vx: 0.2 + Math.random() * 0.35,
      vy: 0.3 + Math.random() * 0.7,
      hue: 32 + (i % 5) * 8,
      phase: i * 0.9,
    }));
    const state = { stars, nodes, spheres, bokeh };

    let w = 0;
    let h = 0;
    function resize() {
      if (!canvas) return;
      const parent = canvas.parentElement;
      const rect = contained && parent ? parent.getBoundingClientRect() : null;
      const cssW = Math.max(1, Math.floor(rect ? rect.width : window.innerWidth));
      const cssH = Math.max(1, Math.floor(rect ? rect.height : window.innerHeight));
      const dpr = Math.min(window.devicePixelRatio || 1, contained ? 1.25 : 1.5);
      w = cssW;
      h = cssH;
      canvas.width = Math.floor(cssW * dpr);
      canvas.height = Math.floor(cssH * dpr);
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    resize();

    let rafId = 0;
    let last = performance.now();
    let elapsed = 2.4; // start mid-wave for richer initial frame
    let hidden = false;

    const onVisibility = () => {
      hidden = document.hidden;
      if (!hidden) last = performance.now();
    };
    const onPointer = (e: PointerEvent) => {
      if (contained) return;
      pointerRef.current.x = e.clientX / Math.max(1, window.innerWidth);
      pointerRef.current.y = e.clientY / Math.max(1, window.innerHeight);
    };

    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisibility);
    if (!contained) {
      window.addEventListener("pointermove", onPointer, { passive: true });
    }

    function step(now: number) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!hidden) {
        elapsed += dt;

        // Update particle velocities for warp & neural scenes
        if (theme.animationType === "cosmic_galaxy") {
          for (const s of state.stars) {
            s.z -= dt * (contained ? 0.18 : 0.24);
            if (s.z <= 0.04) {
              s.x = (Math.random() - 0.5) * 1.9;
              s.y = (Math.random() - 0.5) * 1.9;
              s.z = 1;
            }
          }
        } else if (theme.animationType === "neural_net") {
          for (const n of state.nodes) {
            n.x += n.vx * dt;
            n.y += n.vy * dt;
            if (n.x < 0 || n.x > 1) n.vx *= -1;
            if (n.y < 0 || n.y > 1) n.vy *= -1;
          }
        }

        drawFrame(
          ctx!,
          w,
          h,
          elapsed,
          theme.animationType,
          pointerRef.current.x,
          pointerRef.current.y,
          state,
          contained
        );
      }
      if (shouldAnimate) {
        rafId = requestAnimationFrame(step);
      }
    }

    // Paint initial frame immediately
    drawFrame(
      ctx,
      w,
      h,
      elapsed,
      theme.animationType,
      pointerRef.current.x,
      pointerRef.current.y,
      state,
      contained
    );

    if (shouldAnimate) {
      rafId = requestAnimationFrame(step);
    }

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
      if (!contained) {
        window.removeEventListener("pointermove", onPointer);
      }
    };
  }, [theme.animationType, hasCustomImage, contained, animate]);

  if (hasCustomImage) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`${
        contained ? "absolute inset-0 h-full w-full" : "fixed inset-0 h-screen w-screen"
      } pointer-events-none select-none z-0 ${className}`}
    />
  );
}
