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
  1: "Poor",
  2: "Fair",
  3: "Good",
  4: "Very Good",
  5: "Loved it!",
};

const SMPTE_BARS = [
  "#e2e8f0",
  "#facc15",
  "#22d3ee",
  "#4ade80",
  "#e879f9",
  "#ef4444",
] as const;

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
      setErrorMessage("Please select a star rating.");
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
          body?.error || "Failed to send feedback. Please try again.",
        );
        return;
      }

      setIsSuccess(true);
      autoCloseTimerRef.current = setTimeout(() => {
        handleClose();
      }, 3200);
    } catch {
      setErrorMessage("Signal lost. Check your connection and retry.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const activeRating = hoveredRating || rating;
  const channelBadge = `${formatChannelCode(channelInfo.channel)} · ${channelInfo.channelName.toUpperCase()}`;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
      onClick={(e) => {
        e.stopPropagation();
        handleClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="tv-feedback-menu-title"
    >
      <div
        className="relative w-full max-w-lg bg-neutral-950/95 border border-neutral-700/90 rounded-lg shadow-[0_24px_64px_rgba(0,0,0,0.85),0_0_0_1px_rgba(255,255,255,0.06)] overflow-hidden text-neutral-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Thin SMPTE Broadcast Color Bar Strip */}
        <div aria-hidden="true" className="grid grid-cols-6 h-1 w-full">
          {SMPTE_BARS.map((color) => (
            <div key={color} style={{ backgroundColor: color }} />
          ))}
        </div>

        {/* Subtle CRT Scanlines Overlay */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 opacity-[0.12]"
          style={{
            backgroundImage:
              "repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0, 0, 0, 0.85) 2px, rgba(0, 0, 0, 0.85) 3px)",
          }}
        />

        {/* Retro OSD Header (no top exit button) */}
        <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-neutral-800 bg-neutral-900/70">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-2 h-2 rounded-full bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.8)] shrink-0" />
            <h2
              id="tv-feedback-menu-title"
              className="font-silkscreen text-xs sm:text-sm tracking-wider text-neutral-100 m-0"
            >
              TV MENU // FEEDBACK
            </h2>
          </div>

          <span className="font-mono text-[11px] px-2.5 py-0.5 rounded bg-neutral-900 border border-neutral-700/80 text-neutral-300 truncate max-w-full">
            {channelBadge}
          </span>
        </div>

        {/* Content */}
        {isSuccess ? (
          <div className="relative z-20 px-6 py-10 flex flex-col items-center text-center gap-3">
            <div className="w-12 h-12 rounded-full border border-emerald-400/40 bg-emerald-500/10 flex items-center justify-center text-emerald-400">
              <svg
                className="w-6 h-6"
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
            <h3 className="font-silkscreen text-base text-neutral-100 tracking-wide m-0">
              FEEDBACK SENT
            </h3>
            <p className="font-mono text-xs text-neutral-400 max-w-sm m-0 leading-relaxed">
              Thanks for tuning in to{" "}
              <span className="text-neutral-200 font-semibold">
                {channelBadge}
              </span>
              . Your feedback has been saved.
            </p>
            <button
              type="button"
              onClick={handleClose}
              className="mt-2 font-silkscreen text-[11px] px-4 py-2 bg-neutral-100 hover:bg-white text-neutral-950 font-bold rounded-md cursor-pointer transition-colors"
            >
              DONE
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="relative z-20">
            <div className="p-5 flex flex-col gap-5 max-h-[68vh] overflow-y-auto">
              {errorMessage && (
                <div
                  role="alert"
                  className="px-3 py-2 border border-red-500/40 bg-red-500/10 text-red-400 font-mono text-xs rounded-md flex items-center gap-2"
                >
                  <span className="font-silkscreen text-[10px]">ERR</span>
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* 1. Star Rating (Required) */}
              <div className="flex flex-col gap-2">
                <label className="font-silkscreen text-[11px] tracking-wide text-neutral-300 flex items-center justify-between">
                  <span>
                    RATE CHANNEL <span className="text-red-400">*</span>
                  </span>
                  <span className="font-mono text-xs text-amber-400 min-h-[16px]">
                    {RATING_LABELS[activeRating] || ""}
                  </span>
                </label>

                <div className="flex items-center gap-1.5">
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
                        className={`p-1.5 rounded-md transition-all cursor-pointer hover:scale-110 active:scale-95 ${
                          isFilled
                            ? "text-amber-400 drop-shadow-[0_0_8px_rgba(251,191,36,0.45)]"
                            : "text-neutral-600 hover:text-neutral-400"
                        }`}
                      >
                        <svg
                          width="26"
                          height="26"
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
                  className="font-silkscreen text-[11px] tracking-wide text-neutral-300 flex items-center justify-between"
                >
                  <span>COMMENTS (OPTIONAL)</span>
                  <span className="font-mono text-[11px] text-neutral-500">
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
                  className="w-full min-h-[96px] bg-neutral-900/90 border border-neutral-700/90 focus:border-cyan-400/80 font-mono text-sm text-neutral-100 placeholder:text-neutral-500 px-3 py-2.5 rounded-md outline-none resize-y transition-colors"
                />
              </div>

              {/* 3. Email (Optional) */}
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="tv-feedback-email"
                  className="font-silkscreen text-[11px] tracking-wide text-neutral-300"
                >
                  EMAIL (OPTIONAL)
                </label>
                <input
                  id="tv-feedback-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com (only if you'd like a reply)"
                  className="w-full bg-neutral-900/90 border border-neutral-700/90 focus:border-cyan-400/80 font-mono text-sm text-neutral-100 placeholder:text-neutral-500 px-3 py-2 rounded-md outline-none transition-colors"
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

            {/* Footer (clean Cancel + Submit) */}
            <div className="px-5 py-3.5 border-t border-neutral-800 bg-neutral-900/50 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={handleClose}
                disabled={isSubmitting}
                className="font-silkscreen text-[11px] px-3.5 py-2 text-neutral-400 hover:text-neutral-100 hover:bg-neutral-800/80 rounded-md cursor-pointer disabled:opacity-40 transition-colors"
              >
                CANCEL
              </button>
              <button
                type="submit"
                disabled={isSubmitting || rating === 0}
                className="font-silkscreen text-[11px] px-4 py-2 bg-neutral-100 hover:bg-white text-neutral-950 font-bold rounded-md shadow-sm cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-all"
              >
                {isSubmitting ? "SENDING..." : "SUBMIT"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
