"use client";

import React from "react";
import { useUIPreferences } from "../context/UIPreferencesContext";
import { FEATURE_FLAGS } from "../config/features";
import { PointerLight } from "../effects/PointerLight";
import { HeartbeatRipple } from "../effects/HeartbeatRipple";
import { RaindropRipples } from "../effects/RaindropRipples";
import { SearchLight } from "../effects/SearchLight";
import { MatrixEffect } from "../effects/MatrixEffect";
import styles from "./BackgroundCanvas.module.css";

export function BackgroundCanvas() {
  const { pattern, isRandomizeEnabled, activeRandomEffect } = useUIPreferences();

  // When Randomize Experience is active, illuminate via exactly 1 randomly chosen effect.
  // When inactive, fallback to explicit FEATURE_FLAGS.
  const showPointerLight = isRandomizeEnabled
    ? activeRandomEffect === "POINTER_LIGHT"
    : FEATURE_FLAGS.ENABLE_POINTER_LIGHT;

  const showHeartbeatRipple = isRandomizeEnabled
    ? activeRandomEffect === "HEARTBEAT_RIPPLE"
    : FEATURE_FLAGS.ENABLE_HEARTBEAT_RIPPLE;

  const showRaindropRipple = isRandomizeEnabled
    ? activeRandomEffect === "RAINDROP_RIPPLE"
    : FEATURE_FLAGS.ENABLE_RAINDROP_RIPPLE;

  const showSearchLight = isRandomizeEnabled
    ? activeRandomEffect === "SEARCH_LIGHT"
    : FEATURE_FLAGS.ENABLE_SEARCH_LIGHT;

  const showMatrix = isRandomizeEnabled
    ? activeRandomEffect === "MATRIX"
    : FEATURE_FLAGS.ENABLE_MATRIX;

  const getPatternClass = () => {
    switch (pattern) {
      case "diamond":
        return styles.diamondMesh;
      case "diamond-alternate":
        return styles.diamondAlternate;
      case "dual-grid":
        return styles.dualGrid;
      case "dots":
        return styles.dotMatrix;
      case "crosshair":
        return styles.crosshairMatrix;
      case "isometric-cubes":
        return styles.isometricCubes;
      case "ruler-grid":
        return styles.defaultGrid;
      default:
        return styles.diamondAlternate;
    }
  };

  const getPatternStrokeMaskClass = () => {
    switch (pattern) {
      case "diamond":
        return styles.maskDiamondMesh;
      case "diamond-alternate":
        return styles.maskDiamondAlternate;
      case "dual-grid":
        return styles.maskDualGrid;
      case "dots":
        return styles.maskDotMatrix;
      case "crosshair":
        return styles.maskCrosshairMatrix;
      case "isometric-cubes":
        return styles.maskIsometricCubes;
      case "ruler-grid":
        return styles.maskDefaultGrid;
      default:
        return styles.maskDiamondAlternate;
    }
  };

  return (
    <div className={styles.canvasContainer} aria-hidden="true">
      {/* Background ambient glows matching react-native-ruler-date-picker */}
      <div className={styles.glowTop} />
      <div className={styles.glowAccent} />

      {/* Base Pattern Grid Layer (z-index: 1) */}
      <div className={`${styles.patternLayer} ${getPatternClass()}`} suppressHydrationWarning />

      {/* Interactive Light strictly illuminating pattern wireframe strokes (z-index: 2) */}
      {showPointerLight && (
        <div className={`${styles.lightMaskContainer} ${getPatternStrokeMaskClass()}`} suppressHydrationWarning>
          <PointerLight />
        </div>
      )}

      {/* Rhythmic Heartbeat Ripple illuminating pattern wireframe strokes (z-index: 2) */}
      {showHeartbeatRipple && (
        <div className={`${styles.lightMaskContainer} ${getPatternStrokeMaskClass()}`} suppressHydrationWarning>
          <HeartbeatRipple />
        </div>
      )}

      {/* Random Raindrop Ripples illuminating pattern wireframe strokes (z-index: 2) */}
      {showRaindropRipple && (
        <div className={`${styles.lightMaskContainer} ${getPatternStrokeMaskClass()}`} suppressHydrationWarning>
          <RaindropRipples />
        </div>
      )}

      {/* Wandering Search Light illuminating pattern wireframe strokes (z-index: 2) */}
      {showSearchLight && (
        <div className={`${styles.lightMaskContainer} ${getPatternStrokeMaskClass()}`} suppressHydrationWarning>
          <SearchLight />
        </div>
      )}

      {/* Matrix Digital Rain illuminating pattern wireframe strokes (z-index: 2) */}
      {showMatrix && (
        <div className={`${styles.lightMaskContainer} ${getPatternStrokeMaskClass()}`} suppressHydrationWarning>
          <MatrixEffect />
        </div>
      )}
    </div>
  );
}
