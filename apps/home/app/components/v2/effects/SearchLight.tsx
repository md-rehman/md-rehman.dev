"use client";

import React, { useState, useEffect, useRef } from "react";
import { SEARCH_LIGHT_CONFIG } from "../config/features";
import styles from "./SearchLight.module.css";

interface Waypoint {
  rx: number; // 0..1 (relative viewport width)
  ry: number; // 0..1 (relative viewport height)
}

interface SearchLightItem {
  id: number;
  size: number;
  duration: number; // ms
  startTime: number;
  waypoints: Waypoint[];
  colorCenter: string;
  colorEdge: string;
}

const COLOR_VARIANTS = [
  {
    center: "var(--color-accent, #007aff)",
    edge: "var(--color-accent-secondary, #8b5cf6)",
  },
  {
    center: "var(--color-accent-secondary, #8b5cf6)",
    edge: "var(--color-accent, #007aff)",
  },
  {
    center: "color-mix(in srgb, var(--color-accent, #007aff) 75%, #ffffff)",
    edge: "var(--color-accent, #007aff)",
  },
  {
    center: "color-mix(in srgb, var(--color-accent-secondary, #8b5cf6) 75%, #ffffff)",
    edge: "var(--color-accent-secondary, #8b5cf6)",
  },
  {
    center: "var(--color-accent, #007aff)",
    edge: "color-mix(in srgb, var(--color-accent-secondary, #8b5cf6) 75%, #38bdf8)",
  },
];

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (
    2 * p1 +
    (-p0 + p2) * t +
    (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
    (-p0 + 3 * p1 - 3 * p2 + p3) * t3
  );
}

function evaluateSpline(points: Waypoint[], progress: number): Waypoint {
  const n = points.length - 1;
  const clamped = Math.max(0, Math.min(progress, 0.9999));
  const scaled = clamped * n;
  const idx = Math.floor(scaled);
  const u = scaled - idx;

  const p0 = points[Math.max(0, idx - 1)]!;
  const p1 = points[idx]!;
  const p2 = points[Math.min(n, idx + 1)]!;
  const p3 = points[Math.min(n, idx + 2)]!;

  return {
    rx: catmullRom(p0.rx, p1.rx, p2.rx, p3.rx, u),
    ry: catmullRom(p0.ry, p1.ry, p2.ry, p3.ry, u),
  };
}

function generatePath(): Waypoint[] {
  // Edges: 0 = Top, 1 = Right, 2 = Bottom, 3 = Left
  const startEdge = Math.floor(Math.random() * 4);
  let exitEdge = Math.floor(Math.random() * 4);
  while (exitEdge === startEdge) {
    exitEdge = Math.floor(Math.random() * 4);
  }

  const margin = 0.22; // 22% offscreen for complete entry/exit
  const getEdgePoint = (edge: number): Waypoint => {
    switch (edge) {
      case 0: // Top
        return { rx: 0.1 + Math.random() * 0.8, ry: -margin };
      case 1: // Right
        return { rx: 1 + margin, ry: 0.1 + Math.random() * 0.8 };
      case 2: // Bottom
        return { rx: 0.1 + Math.random() * 0.8, ry: 1 + margin };
      case 3: // Left
      default:
        return { rx: -margin, ry: 0.1 + Math.random() * 0.8 };
    }
  };

  const pStart = getEdgePoint(startEdge);
  const pEnd = getEdgePoint(exitEdge);

  // 2 to 3 interior wandering waypoints inside the screen
  const numInterior = 2 + Math.floor(Math.random() * 2);
  const interior: Waypoint[] = [];
  for (let i = 0; i < numInterior; i++) {
    interior.push({
      rx: 0.12 + Math.random() * 0.76,
      ry: 0.12 + Math.random() * 0.76,
    });
  }

  return [pStart, ...interior, pEnd];
}

let nextId = 0;

function createSearchLight(now: number, progressOffset: number = 0): SearchLightItem {
  const [minDur, maxDur] = SEARCH_LIGHT_CONFIG.DURATION_RANGE_SEC;
  const [minSize, maxSize] = SEARCH_LIGHT_CONFIG.SIZE_RANGE_PX;

  const duration = Math.round((minDur + Math.random() * (maxDur - minDur)) * 1000);
  const size = Math.round(minSize + Math.random() * (maxSize - minSize));
  const variant = COLOR_VARIANTS[Math.floor(Math.random() * COLOR_VARIANTS.length)]!;

  return {
    id: ++nextId,
    size,
    duration,
    startTime: now - duration * progressOffset,
    waypoints: generatePath(),
    colorCenter: variant.center,
    colorEdge: variant.edge,
  };
}

/**
 * SearchLight
 *
 * Spawns 2-5 ambient search lights that enter from the screen edges,
 * wander across the viewport in smooth organic curves, and exit off-screen.
 * Each light features a dual-color radial gradient illuminating the pattern wireframe.
 */
export function SearchLight() {
  const [lights, setLights] = useState<SearchLightItem[]>([]);
  const lightsRef = useRef<SearchLightItem[]>([]);
  const domRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const rafIdRef = useRef<number | null>(null);
  const isMountedRef = useRef<boolean>(true);

  // Keep ref in sync with state for RAF loop
  useEffect(() => {
    lightsRef.current = lights;
  }, [lights]);

  useEffect(() => {
    isMountedRef.current = true;

    // Check reduced motion
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    // Schedule initial lights asynchronously to avoid cascading renders
    const initTimer = setTimeout(() => {
      if (!isMountedRef.current) return;
      const now = performance.now();
      const [minCount, maxCount] = SEARCH_LIGHT_CONFIG.COUNT_RANGE;
      const initialCount = Math.floor(minCount + Math.random() * (maxCount - minCount + 1));
      const initialLights: SearchLightItem[] = [];
      for (let i = 0; i < initialCount; i++) {
        const progressOffset = (i / initialCount) * 0.75 + Math.random() * 0.15;
        initialLights.push(createSearchLight(now, progressOffset));
      }
      setLights(initialLights);
      lightsRef.current = initialLights;
    }, 0);

    const animate = (time: number) => {
      if (!isMountedRef.current) return;

      const currentLights = lightsRef.current;
      const w = window.innerWidth;
      const h = window.innerHeight;

      let hasFinished = false;
      const survivors: SearchLightItem[] = [];

      for (const light of currentLights) {
        const elapsed = time - light.startTime;
        const progress = elapsed / light.duration;

        if (progress >= 1) {
          hasFinished = true;
          domRefs.current.delete(light.id);
          continue;
        }

        survivors.push(light);

        const el = domRefs.current.get(light.id);
        if (el) {
          const pt = evaluateSpline(light.waypoints, progress);
          const x = pt.rx * w;
          const y = pt.ry * h;

          // Smooth opacity: fade in for first 10%, breathe in middle, fade out for last 10%
          let opacity = 1;
          if (progress < 0.1) {
            opacity = progress / 0.1;
          } else if (progress > 0.9) {
            opacity = Math.max(0, (1 - progress) / 0.1);
          } else {
            // Subtle living breathing pulse
            opacity = 0.85 + 0.15 * Math.sin(progress * 16 + light.id);
          }

          el.style.transform = `translate3d(${x - light.size * 0.5}px, ${y - light.size * 0.5}px, 0)`;
          el.style.opacity = `${opacity.toFixed(3)}`;
        }
      }

      // Maintain search lights count within SEARCH_LIGHT_CONFIG.COUNT_RANGE
      const [minCount, maxCount] = SEARCH_LIGHT_CONFIG.COUNT_RANGE;
      if (hasFinished || survivors.length < minCount) {
        const targetCount = Math.floor(minCount + Math.random() * (maxCount - minCount + 1));
        while (survivors.length < targetCount) {
          survivors.push(createSearchLight(time, 0));
        }
        setLights(survivors);
        lightsRef.current = survivors;
      }

      rafIdRef.current = requestAnimationFrame(animate);
    };

    rafIdRef.current = requestAnimationFrame(animate);

    return () => {
      isMountedRef.current = false;
      clearTimeout(initTimer);
      if (rafIdRef.current) {
        cancelAnimationFrame(rafIdRef.current);
      }
    };
  }, []);

  return (
    <div
      className={styles.container}
      style={{ "--light-blur": `${SEARCH_LIGHT_CONFIG.BLUR_RADIUS_PX}px` } as React.CSSProperties}
      aria-hidden="true"
    >
      {lights.map((light) => (
        <div
          key={light.id}
          ref={(node) => {
            if (node) {
              domRefs.current.set(light.id, node);
            } else {
              domRefs.current.delete(light.id);
            }
          }}
          className={styles.searchLight}
          style={
            {
              width: `${light.size}px`,
              height: `${light.size}px`,
              "--light-color-center": light.colorCenter,
              "--light-color-edge": light.colorEdge,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
