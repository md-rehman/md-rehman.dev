"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";

export interface TvChannelFeedbackInfo {
  channel: number;
  channelName: string;
  channelTitle: string | null;
  channelDescription: string | null;
  channelStatus: "active" | "no-service";
  tvOverlay?: string;
  volume?: number;
}

interface TvFeedbackMenuProps {
  isOpen: boolean;
  onClose: () => void;
  channelInfo: TvChannelFeedbackInfo;
}

const RATING_LABELS: Record<number, string> = {
  1: "1/5 · WEAK SIGNAL",
  2: "2/5 · FUZZY",
  3: "3/5 · WATCHABLE",
  4: "4/5 · SHARP",
  5: "5/5 · CRYSTAL CLEAR",
};

const MAX_FEEDBACK_CHARS = 5000;

function formatChannelCode(channel: number): string {
  return `CH ${String(channel).padStart(3, "0")}`;
}

function getTvFeedbackEndpoint(): string {
  const configuredBase = process.env.NEXT_PUBLIC_FEEDBACK_API_BASE?.replace(
    /\/$/,
    "",
  );
  if (configuredBase) {
    return `${configuredBase}/api/tv-set/feedback/add`;
  }

  if (typeof window !== "undefined") {
    if (window.location.port === "3011") {
      return "http://localhost:4000/api/tv-set/feedback/add";
    }
    if (
      window.location.hostname.endsWith(".vercel.app") &&
      window.location.hostname !== "md-rehman.dev"
    ) {
      return "https://md-rehman.dev/api/tv-set/feedback/add";
    }
  }

  return "/api/tv-set/feedback/add";
}

export const TvFeedbackMenu: React.FC<TvFeedbackMenuProps> = ({
  isOpen,
  onClose,
  channelInfo,
}) => {
  const [rating, setRating] = useState<number>(0);
  const [hoveredRating, setHoveredRating] = useState<number>(0);
  const [feedback, setFeedback] = useState("");
  const [email, setEmail] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimers = useCallback(() => {
    if (resetTimerRef.current) {
      clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
    if (autoCloseTimerRef.current) {
      clearTimeout(autoCloseTimerRef.current);
      autoCloseTimerRef.current = null;
    }
  }, []);

  const resetForm = useCallback(() => {
    setRating(0);
    setHoveredRating(0);
    setFeedback("");
    setEmail("");
    setHoneypot("");
    setIsSubmitting(false);
    setIsSuccess(false);
    setErrorMessage(null);
  }, []);

  const handleClose = useCallback(() => {
    clearTimers();
    onClose();
    resetTimerRef.current = setTimeout(resetForm, 200);
  }, [clearTimers, onClose, resetForm]);

  useEffect(() => {
    if (!isOpen) return;

    clearTimers();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        handleClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, handleClose, clearTimers]);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (rating === 0) {
      setErrorMessage("SELECT A SIGNAL RATING (1-5 STARS).");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    const payload = {
      rating,
      category: "general",
      feedback: feedback.trim() || null,
      email: email.trim() || null,
      page_url:
        typeof window !== "undefined" ? window.location.pathname : "/tv-set",
      _hp: honeypot,
      metadata: {
        channel: channelInfo.channel,
        channelName: channelInfo.channelName,
        channelTitle: channelInfo.channelTitle,
        channelDescription: channelInfo.channelDescription,
        channelStatus: channelInfo.channelStatus,
        tvOverlay: channelInfo.tvOverlay ?? null,
        volume: channelInfo.volume ?? null,
        userAgent:
          typeof window !== "undefined" ? window.navigator.userAgent : "",
        screenWidth: typeof window !== "undefined" ? window.innerWidth : 0,
        screenHeight: typeof window !== "undefined" ? window.innerHeight : 0,
      },
    };

    try {
      const response = await fetch(getTvFeedbackEndpoint(), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const body = await response.json().catch(() => null);

      if (!response.ok || (body && body.ok === false)) {
        setErrorMessage(
          body?.error || "TRANSMISSION FAILED. PLEASE TRY AGAIN.",
        );
        return;
      }

      setIsSuccess(true);
      autoCloseTimerRef.current = setTimeout(() => {
        handleClose();
      }, 3200);
    } catch {
      setErrorMessage("SIGNAL LOST. CHECK CONNECTION AND RETRY.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const activeRating = hoveredRating || rating;
  const channelBadge = `${formatChannelCode(channelInfo.channel)} · ${channelInfo.channelName.toUpperCase()}`;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/75 backdrop-blur-[2px]"
      onClick={(e) => {
        e.stopPropagation();
        handleClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="tv-feedback-menu-title"
    >
      <div
        className="relative w-full max-w-lg bg-neutral-950/95 border-2 border-lime-500/85 rounded-md shadow-[0_0_45px_rgba(132,204,22,0.25),inset_0_0_28px_rgba(132,204,22,0.08)] overflow-hidden text-lime-400"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Subtle CRT Scanlines Overlay */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 opacity-20"
          style={{
            backgroundImage:
              "repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0, 0, 0, 0.85) 2px, rgba(0, 0, 0, 0.85) 3px)",
          }}
        />

        {/* Retro OSD Header */}
        <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b-2 border-lime-500/40 bg-lime-950/35">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-lime-400 animate-pulse shadow-[0_0_8px_#a3e635] shrink-0" />
            <div className="min-w-0">
              <h2
                id="tv-feedback-menu-title"
                className="font-silkscreen text-xs sm:text-sm tracking-wider text-lime-400 drop-shadow-[0_0_6px_rgba(163,230,53,0.55)] m-0"
              >
                TV MENU // FEEDBACK
              </h2>
              <p className="font-mono text-[11px] text-lime-500/80 m-0 truncate">
                {channelBadge}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Exit Feedback Menu"
            className="font-silkscreen text-[10px] px-2.5 py-1 border border-lime-500/55 bg-black/50 text-lime-300 hover:bg-lime-500/20 hover:border-lime-400 rounded-sm cursor-pointer transition-colors"
          >
            [ESC] EXIT
          </button>
        </div>

        {/* Content */}
        {isSuccess ? (
          <div className="relative z-20 px-6 py-10 flex flex-col items-center text-center gap-3">
            <div className="w-12 h-12 rounded-sm border-2 border-lime-400 bg-lime-500/15 flex items-center justify-center shadow-[0_0_16px_rgba(132,204,22,0.35)]">
              <svg
                className="w-7 h-7 text-lime-300"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                strokeWidth={2.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
            <h3 className="font-silkscreen text-base text-lime-300 tracking-wide m-0">
              TRANSMISSION LOGGED
            </h3>
            <p className="font-mono text-xs text-lime-200/80 max-w-sm m-0 leading-relaxed">
              Thanks for tuning in! Your feedback for{" "}
              <span className="text-lime-400 font-semibold">{channelBadge}</span>{" "}
              has been saved.
            </p>
            <button
              type="button"
              onClick={handleClose}
              className="mt-2 font-silkscreen text-xs px-4 py-2 border border-lime-400 bg-lime-500/20 text-lime-300 hover:bg-lime-500/30 rounded-sm cursor-pointer transition-colors"
            >
              [ DONE ]
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="relative z-20">
            <div className="p-4 sm:p-5 flex flex-col gap-4 max-h-[68vh] overflow-y-auto">
              {errorMessage && (
                <div
                  role="alert"
                  className="px-3 py-2 border border-red-500/70 bg-red-950/50 text-red-300 font-mono text-xs rounded-sm flex items-center gap-2"
                >
                  <span className="font-silkscreen text-red-400">[ERR]</span>
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* 1. Star Rating (Required) */}
              <div className="flex flex-col gap-2">
                <label className="font-silkscreen text-[11px] tracking-wide text-lime-400 flex items-center justify-between">
                  <span>
                    SIGNAL RATING <span className="text-red-400">*</span>
                  </span>
                  <span className="font-mono text-[11px] text-lime-300/90 min-h-[16px]">
                    {RATING_LABELS[activeRating] || "SELECT 1 - 5"}
                  </span>
                </label>

                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => {
                    const isFilled = activeRating >= star;
                    return (
                      <button
                        key={star}
                        type="button"
                        onMouseEnter={() => setHoveredRating(star)}
                        onMouseLeave={() => setHoveredRating(0)}
                        onClick={() => {
                          setRating(star);
                          if (errorMessage) setErrorMessage(null);
                        }}
                        aria-label={`${star} star${star > 1 ? "s" : ""}`}
                        className={`p-1.5 rounded-sm border transition-all cursor-pointer active:scale-95 ${
                          isFilled
                            ? "border-lime-400/80 bg-lime-500/15 text-lime-300 shadow-[0_0_12px_rgba(132,204,22,0.3)]"
                            : "border-lime-900/70 bg-black/50 text-lime-900 hover:border-lime-600 hover:text-lime-500"
                        }`}
                      >
                        <svg
                          width="22"
                          height="22"
                          viewBox="0 0 24 24"
                          fill={isFilled ? "currentColor" : "none"}
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                        </svg>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Comments (Optional) */}
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="tv-feedback-comments"
                  className="font-silkscreen text-[11px] tracking-wide text-lime-400 flex items-center justify-between"
                >
                  <span>MESSAGE LOG (OPTIONAL)</span>
                  <span className="font-mono text-[10px] text-lime-500/80">
                    {feedback.length} / {MAX_FEEDBACK_CHARS}
                  </span>
                </label>
                <textarea
                  id="tv-feedback-comments"
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  maxLength={MAX_FEEDBACK_CHARS}
                  rows={4}
                  placeholder="How are the channels, visuals, or remote controls feeling?"
                  className="w-full min-h-[96px] bg-black/75 border border-lime-500/45 focus:border-lime-400 focus:shadow-[0_0_12px_rgba(132,204,22,0.25)] font-mono text-sm text-lime-100 placeholder:text-lime-700/80 px-3 py-2.5 rounded-sm outline-none resize-y"
                />
              </div>

              {/* 3. Email (Optional) */}
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="tv-feedback-email"
                  className="font-silkscreen text-[11px] tracking-wide text-lime-400"
                >
                  EMAIL (OPTIONAL)
                </label>
                <input
                  id="tv-feedback-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com (only if you'd like a reply)"
                  className="w-full bg-black/75 border border-lime-500/45 focus:border-lime-400 focus:shadow-[0_0_12px_rgba(132,204,22,0.25)] font-mono text-sm text-lime-100 placeholder:text-lime-700/80 px-3 py-2 rounded-sm outline-none"
                />
              </div>

              {/* Hidden Honeypot */}
              <input
                type="text"
                name="_hp"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
                style={{ display: "none" }}
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
              />
            </div>

            {/* Retro OSD Footer */}
            <div className="px-4 py-3 border-t-2 border-lime-500/40 bg-lime-950/25 flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[10px] text-lime-500/75">
                META: {formatChannelCode(channelInfo.channel)} INCLUDED
              </span>

              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={handleClose}
                  disabled={isSubmitting}
                  className="font-silkscreen text-[11px] px-3 py-1.5 border border-lime-500/45 text-lime-400 hover:bg-lime-500/15 rounded-sm cursor-pointer disabled:opacity-40 transition-colors"
                >
                  CANCEL
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || rating === 0}
                  className="font-silkscreen text-[11px] px-4 py-1.5 bg-lime-500 hover:bg-lime-400 text-neutral-950 font-bold rounded-sm shadow-[0_0_14px_rgba(132,204,22,0.4)] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                >
                  {isSubmitting ? "SENDING..." : "SUBMIT >"}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
