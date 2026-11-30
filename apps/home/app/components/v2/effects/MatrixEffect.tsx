"use client";

import React, { useEffect, useRef } from "react";
import { MATRIX_CONFIG } from "../config/features";
import styles from "./MatrixEffect.module.css";

type RgbTuple = [number, number, number];

interface GradientPalette {
  headColor: string;
  headRgb: RgbTuple;
  accentRgb: RgbTuple;
  secondaryRgb: RgbTuple;
  tertiaryRgb: RgbTuple;
  /** Precomputed rgba strings across trail index ratio [0..LUT_STEPS-1] */
  trailLut: string[];
}

interface MatrixStream {
  colIndex: number;
  x: number;
  /** Head Y coordinate in pixels (grows downward) */
  y: number;
  lastStepRow: number;
  speedPxPerSec: number;
  trailLength: number;
  /** Ring buffer of glyphs per grid row index */
  glyphs: string[];
  delayRemainingSec: number;
}

const LUT_STEPS = 24;

function lerpChannel(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * t);
}

function lerpRgb(c0: RgbTuple, c1: RgbTuple, t: number): RgbTuple {
  return [
    lerpChannel(c0[0], c1[0], t),
    lerpChannel(c0[1], c1[1], t),
    lerpChannel(c0[2], c1[2], t),
  ];
}

function rgba(rgb: RgbTuple, alpha: number): string {
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha.toFixed(3)})`;
}

/**
 * Resolves any CSS color variable (including OKLCH relative color syntax)
 * into an sRGB byte tuple using a 1x1 scratch canvas + DOM style probe.
 */
function resolveCssVarToRgb(
  probeEl: HTMLSpanElement,
  scratchCtx: CanvasRenderingContext2D,
  cssExpr: string,
  fallback: RgbTuple
): RgbTuple {
  probeEl.style.color = "";
  probeEl.style.color = cssExpr;
  const resolved = getComputedStyle(probeEl).color;
  if (!resolved) return fallback;

  scratchCtx.clearRect(0, 0, 1, 1);
  scratchCtx.fillStyle = resolved;
  scratchCtx.fillRect(0, 0, 1, 1);
  const pixel = scratchCtx.getImageData(0, 0, 1, 1).data;
  if (pixel[3] === 0) return fallback;
  return [pixel[0] ?? fallback[0], pixel[1] ?? fallback[1], pixel[2] ?? fallback[2]];
}

function buildPalette(probeEl: HTMLSpanElement, scratchCtx: CanvasRenderingContext2D): GradientPalette {
  const isLightMode = document.documentElement.getAttribute("data-theme") === "light";

  const accentRgb = resolveCssVarToRgb(probeEl, scratchCtx, "var(--color-accent)", [0, 122, 255]);
  const accentLightRgb = resolveCssVarToRgb(
    probeEl,
    scratchCtx,
    "var(--color-accent-light)",
    [90, 175, 255]
  );
  const secondaryRgb = resolveCssVarToRgb(
    probeEl,
    scratchCtx,
    "var(--color-accent-secondary)",
    [139, 92, 246]
  );
  const tertiaryRgb = resolveCssVarToRgb(
    probeEl,
    scratchCtx,
    "var(--color-accent-tertiary)",
    [192, 132, 252]
  );

  // Classic bright Matrix head derived from lifted seed accent (or crisp deep ink in light mode)
  const headRgb: RgbTuple = isLightMode
    ? lerpRgb(accentRgb, [15, 23, 42], 0.35)
    : lerpRgb(accentLightRgb, [255, 255, 255], 0.65);
  const headColor = rgba(headRgb, 1);

  const trailLut: string[] = [];
  for (let i = 0; i < LUT_STEPS; i++) {
    const u = i / Math.max(1, LUT_STEPS - 1);
    const rgb =
      u <= 0.5
        ? lerpRgb(accentRgb, secondaryRgb, u * 2)
        : lerpRgb(secondaryRgb, tertiaryRgb, (u - 0.5) * 2);
    const alpha = Math.pow(1 - u, 1.35) * 0.94;
    trailLut.push(rgba(rgb, alpha));
  }

  return {
    headColor,
    headRgb,
    accentRgb,
    secondaryRgb,
    tertiaryRgb,
    trailLut,
  };
}

function randomGlyph(): string {
  const chars = MATRIX_CONFIG.CHARACTERS;
  return chars[Math.floor(Math.random() * chars.length)] ?? "0";
}

function createStreams(viewportWidth: number, viewportHeight: number): MatrixStream[] {
  const cellSize = MATRIX_CONFIG.FONT_SIZE_PX;
  const totalCols = Math.max(1, Math.floor(viewportWidth / cellSize));
  const rowCapacity = Math.ceil(viewportHeight / cellSize) + MATRIX_CONFIG.TRAIL_LENGTH_RANGE[1] + 8;

  const [minLen, maxLen] = MATRIX_CONFIG.TRAIL_LENGTH_RANGE;
  const [minSpeed, maxSpeed] = MATRIX_CONFIG.SPEED_RANGE_PX_PER_SEC;

  // Deterministic spread + jitter so active columns cover left-to-right cleanly
  const colIndices = Array.from({ length: totalCols }, (_, i) => i);
  for (let i = colIndices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [colIndices[i], colIndices[j]] = [colIndices[j]!, colIndices[i]!];
  }
  const activeCount = Math.max(1, Math.round(totalCols * MATRIX_CONFIG.ACTIVE_STREAM_RATIO));
  const chosenCols = colIndices.slice(0, activeCount).sort((a, b) => a - b);

  const horizontalMargin = Math.max(0, (viewportWidth - totalCols * cellSize) * 0.5);

  return chosenCols.map((colIndex) => {
    const trailLength = Math.round(minLen + Math.random() * (maxLen - minLen));
    const speedPxPerSec = minSpeed + Math.random() * (maxSpeed - minSpeed);
    const glyphs = Array.from({ length: rowCapacity }, () => randomGlyph());

    // Scatter initial drops across height & slightly above viewport so rain starts organically
    const startY = -Math.random() * viewportHeight * 0.8 + Math.random() * viewportHeight * 0.65;

    return {
      colIndex,
      x: horizontalMargin + colIndex * cellSize + cellSize * 0.5,
      y: startY,
      lastStepRow: Math.floor(startY / cellSize),
      speedPxPerSec,
      trailLength,
      glyphs,
      delayRemainingSec: Math.random() * 1.4,
    };
  });
}

/**
 * MatrixEffect
 *
 * Renders classic Matrix falling glyph columns tinted dynamically along the active
 * single-seed color gradient (--color-accent -> --color-accent-secondary -> --color-accent-tertiary).
 * Designed to run inside BackgroundCanvas's wireframe mask container.
 */
export function MatrixEffect() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Offscreen 1x1 canvas & probe span to evaluate arbitrary OKLCH / color-mix CSS variables cleanly
    const scratchCanvas = document.createElement("canvas");
    scratchCanvas.width = 1;
    scratchCanvas.height = 1;
    const scratchCtx = scratchCanvas.getContext("2d", { willReadFrequently: true });
    if (!scratchCtx) return;

    const probeEl = document.createElement("span");
    probeEl.style.display = "none";
    document.body.appendChild(probeEl);

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resizeCanvas = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resizeCanvas();

    let palette = buildPalette(probeEl, scratchCtx);
    let streams = createStreams(width, height);

    const refreshPalette = () => {
      palette = buildPalette(probeEl, scratchCtx);
    };

    const observer = new MutationObserver(refreshPalette);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["style", "data-theme"],
    });

    const handleResize = () => {
      resizeCanvas();
      streams = createStreams(width, height);
    };
    window.addEventListener("resize", handleResize);

    const cellSize = MATRIX_CONFIG.FONT_SIZE_PX;
    const glowScale = Math.max(0, Math.min(2, MATRIX_CONFIG.GLOW_BLUR_PX / 12));
    const [minLen, maxLen] = MATRIX_CONFIG.TRAIL_LENGTH_RANGE;
    const [minSpeed, maxSpeed] = MATRIX_CONFIG.SPEED_RANGE_PX_PER_SEC;
    const auraHalfWidth = cellSize * 0.42 + MATRIX_CONFIG.GLOW_BLUR_PX * 0.25;
    const glyphFont = `700 ${cellSize}px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;

    let lastTimestamp = performance.now();
    let rafId = 0;

    const render = (now: number) => {
      // Clamp dt to 50ms max so returning from background tab never teleports streams
      const dt = Math.min(0.05, Math.max(0, (now - lastTimestamp) / 1000));
      lastTimestamp = now;

      ctx.clearRect(0, 0, width, height);
      ctx.font = glyphFont;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      const maxRowScreen = Math.ceil(height / cellSize) + 1;

      for (const stream of streams) {
        if (stream.delayRemainingSec > 0) {
          stream.delayRemainingSec -= dt;
          continue;
        }

        stream.y += stream.speedPxPerSec * dt;
        const headRow = Math.floor(stream.y / cellSize);

        // Mutate a fresh leading glyph when crossing into a new row cell
        if (headRow > stream.lastStepRow) {
          const slot = ((headRow % stream.glyphs.length) + stream.glyphs.length) % stream.glyphs.length;
          stream.glyphs[slot] = randomGlyph();
          stream.lastStepRow = headRow;
        }

        const tailRow = headRow - stream.trailLength;
        const tailPixelY = tailRow * cellSize;
        const headPixelY = headRow * cellSize + cellSize * 0.5;

        // Reset stream seamlessly above the top edge once its entire trail exits bottom
        if (tailPixelY > height + cellSize) {
          stream.y = -(Math.random() * cellSize * 6);
          stream.lastStepRow = Math.floor(stream.y / cellSize);
          stream.trailLength = Math.round(minLen + Math.random() * (maxLen - minLen));
          stream.speedPxPerSec = minSpeed + Math.random() * (maxSpeed - minSpeed);
          stream.delayRemainingSec = Math.random() * 1.2;
          continue;
        }

        // 1. Subtle gradient trail aura along column so thin 1.5px pattern strokes glow softly
        const visibleTopY = Math.max(0, tailPixelY);
        const visibleBottomY = Math.min(height, headPixelY + cellSize * 0.55);
        if (glowScale > 0 && visibleBottomY > visibleTopY) {
          const auraGrad = ctx.createLinearGradient(0, tailPixelY, 0, headPixelY + cellSize * 0.55);
          auraGrad.addColorStop(0, rgba(palette.tertiaryRgb, 0));
          auraGrad.addColorStop(0.35, rgba(palette.tertiaryRgb, Math.min(1, 0.24 * glowScale)));
          auraGrad.addColorStop(0.7, rgba(palette.secondaryRgb, Math.min(1, 0.36 * glowScale)));
          auraGrad.addColorStop(0.92, rgba(palette.accentRgb, Math.min(1, 0.48 * glowScale)));
          auraGrad.addColorStop(1, rgba(palette.headRgb, Math.min(1, 0.52 * glowScale)));

          ctx.fillStyle = auraGrad;
          ctx.fillRect(
            stream.x - auraHalfWidth,
            visibleTopY,
            auraHalfWidth * 2,
            visibleBottomY - visibleTopY
          );
        }

        // 2. Render visible falling character trail (Head bright + Accent -> Secondary -> Tertiary trail)
        const minDrawRow = Math.max(-1, tailRow);
        const maxDrawRow = Math.min(maxRowScreen, headRow);

        for (let r = minDrawRow; r <= maxDrawRow; r++) {
          const distFromHead = headRow - r;
          const slot = ((r % stream.glyphs.length) + stream.glyphs.length) % stream.glyphs.length;

          // Subtle organic character flickering inside trailing tail
          if (distFromHead > 0 && Math.random() < MATRIX_CONFIG.MUTATION_PROBABILITY * (dt * 60)) {
            stream.glyphs[slot] = randomGlyph();
          }

          const char = stream.glyphs[slot] ?? "0";
          const charY = r * cellSize + cellSize * 0.5;

          if (distFromHead === 0) {
            ctx.fillStyle = palette.headColor;
          } else {
            const ratio = Math.min(1, distFromHead / stream.trailLength);
            const lutIdx = Math.min(
              LUT_STEPS - 1,
              Math.floor(ratio * (LUT_STEPS - 1))
            );
            ctx.fillStyle = palette.trailLut[lutIdx] ?? palette.headColor;
          }

          ctx.fillText(char, stream.x, charY);
        }
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
      window.removeEventListener("resize", handleResize);
      if (probeEl.parentNode) {
        probeEl.parentNode.removeChild(probeEl);
      }
    };
  }, []);

  return <canvas ref={canvasRef} className={styles.matrixCanvas} aria-hidden="true" />;
}
