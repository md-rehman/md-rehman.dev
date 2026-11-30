"use client";

import React, { useSyncExternalStore, useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import styles from "./GlassNavbar.module.css";
import { useUIPreferences } from "../context/UIPreferencesContext";
import { FEATURE_FLAGS } from "../config/features";
import { GlassTooltip } from "../glass/GlassTooltip";
import {
  TvIcon,
  RulerIcon,
  CompanionIcon,
  PlannerIcon,
  LayersIcon,
  DiceIcon,
  SunIcon,
  MoonIcon,
  GithubIcon,
} from "../icons";

const HOME_NAV_ITEMS = [
  { href: "/tv-set", label: "TV-Set", icon: TvIcon },
  { href: "/react-native-ruler-date-picker", label: "Ruler Picker", icon: RulerIcon },
  { href: "/companion", label: "Companion", icon: CompanionIcon },
  { href: "/planner", label: "Planner", icon: PlannerIcon },
];

const MOBILE_FAB_MEDIA_QUERY = "(max-width: 640px)";
const PEEK_DURATION_MS = 2800;

function createShuffledIndices(count: number, lastIndex: number | null): number[] {
  const indices = Array.from({ length: count }, (_, idx) => idx);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [indices[i], indices[j]] = [indices[j]!, indices[i]!];
  }
  if (lastIndex !== null && indices.length > 1 && indices[indices.length - 1] === lastIndex) {
    [indices[0], indices[indices.length - 1]] = [indices[indices.length - 1]!, indices[0]!];
  }
  return indices;
}

function subscribeMobile(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  const mql = window.matchMedia(MOBILE_FAB_MEDIA_QUERY);
  mql.addEventListener("change", callback);
  return () => mql.removeEventListener("change", callback);
}

function getMobileSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia(MOBILE_FAB_MEDIA_QUERY).matches;
}

function getServerMobileSnapshot(): boolean {
  return false;
}

function subscribeTheme(callback: () => void) {
  if (typeof window === "undefined") return () => { };
  const observer = new MutationObserver(callback);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  return () => observer.disconnect();
}

function getThemeSnapshot(): boolean {
  if (typeof document === "undefined") return true;
  return document.documentElement.getAttribute("data-theme") !== "light";
}

function getServerThemeSnapshot(): boolean {
  return true;
}

export function GlassNavbar() {
  const { toggleModal, isRandomizeEnabled, toggleRandomize } = useUIPreferences();
  const isDark = useSyncExternalStore(subscribeTheme, getThemeSnapshot, getServerThemeSnapshot);
  const isMobile = useSyncExternalStore(subscribeMobile, getMobileSnapshot, getServerMobileSnapshot);
  const [isPulsing, setIsPulsing] = useState(false);
  const [isFabOpen, setIsFabOpen] = useState(false);
  const [peekingIndex, setPeekingIndex] = useState<number | null>(null);
  const fabRef = useRef<HTMLDivElement>(null);
  const shuffleBagRef = useRef<number[]>([]);
  const lastPeekIndexRef = useRef<number | null>(null);

  const effectiveFabOpen = isMobile && isFabOpen;
  const activePeekIndex = isMobile && !effectiveFabOpen ? peekingIndex : null;

  // Close mobile FAB stack when tapping/clicking outside or pressing Escape
  useEffect(() => {
    if (!effectiveFabOpen) return;

    const handlePointerDownOutside = (event: PointerEvent) => {
      if (fabRef.current && !fabRef.current.contains(event.target as Node)) {
        setIsFabOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsFabOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDownOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDownOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [effectiveFabOpen]);

  // Mobile attention-grabbing peek-and-look-around animation (1 icon at a time)
  useEffect(() => {
    if (!isMobile || effectiveFabOpen) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    let waitTimer: NodeJS.Timeout | null = null;
    let endTimer: NodeJS.Timeout | null = null;
    let isMounted = true;

    const scheduleNextPeek = (isInitial: boolean) => {
      const delay = isInitial
        ? Math.round(2000 + Math.random() * 1500)
        : Math.round(4000 + Math.random() * 3000);

      waitTimer = setTimeout(() => {
        if (!isMounted) return;

        if (shuffleBagRef.current.length === 0) {
          shuffleBagRef.current = createShuffledIndices(
            HOME_NAV_ITEMS.length,
            lastPeekIndexRef.current
          );
        }

        const nextIdx = shuffleBagRef.current.pop() ?? 0;
        lastPeekIndexRef.current = nextIdx;
        setPeekingIndex(nextIdx);

        endTimer = setTimeout(() => {
          if (!isMounted) return;
          setPeekingIndex(null);
          scheduleNextPeek(false);
        }, PEEK_DURATION_MS);
      }, delay);
    };

    scheduleNextPeek(true);

    return () => {
      isMounted = false;
      if (waitTimer) clearTimeout(waitTimer);
      if (endTimer) clearTimeout(endTimer);
    };
  }, [isMobile, effectiveFabOpen]);

  // Attention-grabbing pulse when Randomize is in OFF state
  useEffect(() => {
    if (isRandomizeEnabled) return;

    let pulseTimer: NodeJS.Timeout | null = null;
    let resetTimer: NodeJS.Timeout | null = null;
    let isMounted = true;

    const scheduleNextPulse = () => {
      // Random interval between 6s and 11s
      const delay = Math.round(6000 + Math.random() * 5000);
      pulseTimer = setTimeout(() => {
        if (!isMounted) return;
        setIsPulsing(true);

        // Reset pulse after heartbeat animation completes (900ms)
        resetTimer = setTimeout(() => {
          if (!isMounted) return;
          setIsPulsing(false);
          scheduleNextPulse();
        }, 900);
      }, delay);
    };

    scheduleNextPulse();

    return () => {
      isMounted = false;
      if (pulseTimer) clearTimeout(pulseTimer);
      if (resetTimer) clearTimeout(resetTimer);
    };
  }, [isRandomizeEnabled]);

  const toggleTheme = () => {
    const nextTheme = isDark ? "light" : "nebula";
    document.documentElement.setAttribute("data-theme", nextTheme);
    localStorage.setItem("app-theme", nextTheme);
  };

  const handleFabPointerEnter = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isMobile || e.pointerType !== "mouse") return;
    setPeekingIndex(null);
    setIsFabOpen(true);
  };

  const handleFabPointerLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isMobile || e.pointerType !== "mouse") return;
    setIsFabOpen(false);
  };

  const handleBrandClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!isMobile) return;
    e.preventDefault();
    setPeekingIndex(null);
    setIsFabOpen((prev) => !prev);
  };

  return (
    <header className={styles.topbar}>
      <div className={styles.left}>
        <div
          ref={fabRef}
          className={`${styles.mobileFabWrapper} ${effectiveFabOpen ? styles.fabOpen : ""}`}
          style={{ "--total-items": HOME_NAV_ITEMS.length } as React.CSSProperties}
          onPointerEnter={handleFabPointerEnter}
          onPointerLeave={handleFabPointerLeave}
        >
          <Link
            href="/"
            className={styles.brandLink}
            title="Mohd. Rehman Baig"
            aria-label={isMobile ? "Toggle project menu" : "Home"}
            aria-expanded={isMobile ? effectiveFabOpen : undefined}
            aria-controls={isMobile ? "mobile-project-fab-menu" : undefined}
            onClick={handleBrandClick}
          >
            <Image
              src="/logo.png"
              alt="Mohd. Rehman Baig Logo"
              width={28}
              height={28}
              className={styles.brandLogo}
              priority
            />
          </Link>

          <nav
            id="mobile-project-fab-menu"
            className={styles.navItemsGroup}
            aria-label="Projects navigation"
          >
            {HOME_NAV_ITEMS.map((item, index) => {
              const Icon = item.icon;
              const isPeeking = activePeekIndex === index;
              const isCollapsedHidden = isMobile && !effectiveFabOpen && !isPeeking;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`${styles.navButton} ${isPeeking ? styles.peekingItem : ""}`}
                  title={item.label}
                  aria-label={item.label}
                  tabIndex={isCollapsedHidden ? -1 : undefined}
                  aria-hidden={isCollapsedHidden || undefined}
                  style={
                    {
                      "--item-index": index,
                      "--total-items": HOME_NAV_ITEMS.length,
                    } as React.CSSProperties
                  }
                  onClick={() => {
                    if (isMobile) {
                      setPeekingIndex(null);
                      setIsFabOpen(false);
                    }
                  }}
                >
                  <Icon size={16} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      <div className={styles.right}>
        {/* Floating Glass Inspector Modal Launcher (Hidden from Navbar by default, code preserved) */}
        {FEATURE_FLAGS.ENABLE_INSPECTOR_BUTTON && (
          <GlassTooltip content="Open Glass Inspector" placement="bottom">
            <button
              type="button"
              className={styles.iconButton}
              onClick={toggleModal}
              aria-label="Open Glass Inspector"
            >
              <LayersIcon size={18} />
            </button>
          </GlassTooltip>
        )}

        {/* Randomize Experience Toggle Button */}
        <GlassTooltip
          content={
            isRandomizeEnabled
              ? "Randomize: ON (Click to re-roll or disable)"
              : "Randomize Experience (Shuffle color, pattern & effects)"
          }
          placement="bottom"
        >
          <button
            type="button"
            className={`${styles.iconButton} ${
              isRandomizeEnabled ? styles.randomizeActive : ""
            } ${!isRandomizeEnabled && isPulsing ? styles.attentionPulse : ""}`}
            onClick={toggleRandomize}
            aria-label={
              isRandomizeEnabled
                ? "Disable Randomize Experience"
                : "Enable Randomize Experience"
            }
            aria-pressed={isRandomizeEnabled}
          >
            <DiceIcon size={18} />
          </button>
        </GlassTooltip>

        {/* Theme Toggle */}
        <GlassTooltip
          content={`Switch to ${isDark ? "Light" : "Dark"} Mode`}
          placement="bottom"
        >
          <button
            type="button"
            className={styles.iconButton}
            onClick={toggleTheme}
            aria-label="Toggle Theme"
            suppressHydrationWarning
          >
            {isDark ? <SunIcon size={18} /> : <MoonIcon size={18} />}
          </button>
        </GlassTooltip>

        {/* GitHub */}
        <GlassTooltip content="GitHub Profile" placement="bottom">
          <a
            href="https://github.com/md-rehman"
            target="_blank"
            rel="noopener noreferrer"
            className={styles.iconButton}
            aria-label="GitHub"
          >
            <GithubIcon size={18} />
          </a>
        </GlassTooltip>
      </div>
    </header>
  );
}
