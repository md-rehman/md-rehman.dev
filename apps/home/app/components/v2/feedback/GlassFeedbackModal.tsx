"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { addFeedbackAction } from "../../../actions/feedback";
import {
  AlertCircleIcon,
  CheckIcon,
  CloseIcon,
  FeedbackIcon,
  SendIcon,
  StarIcon,
} from "../icons";
import styles from "./GlassFeedback.module.css";

interface GlassFeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
  pageUrl?: string;
}

const RATING_LABELS: Record<number, string> = {
  1: "Poor",
  2: "Fair",
  3: "Good",
  4: "Very Good",
  5: "Loved it! ⭐",
};

const MAX_FEEDBACK_CHARS = 5000;

export function GlassFeedbackModal({
  isOpen,
  onClose,
  pageUrl,
}: GlassFeedbackModalProps) {
  const [rating, setRating] = useState<number>(0);
  const [hoveredRating, setHoveredRating] = useState<number>(0);
  const [feedback, setFeedback] = useState("");
  const [wantsToConnect, setWantsToConnect] = useState(false);
  const [visitorName, setVisitorName] = useState("");
  const [email, setEmail] = useState("");
  const [contactLink, setContactLink] = useState("");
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
    setWantsToConnect(false);
    setVisitorName("");
    setEmail("");
    setContactLink("");
    setHoneypot("");
    setIsSubmitting(false);
    setIsSuccess(false);
    setErrorMessage(null);
  }, []);

  const handleClose = useCallback(() => {
    clearTimers();
    onClose();
    resetTimerRef.current = setTimeout(resetForm, 250);
  }, [clearTimers, onClose, resetForm]);

  useEffect(() => {
    if (!isOpen) return;

    clearTimers();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handleClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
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

    const trimmedName = visitorName.trim();
    const trimmedEmail = email.trim();
    const trimmedContact = contactLink.trim();

    if (wantsToConnect && !trimmedName && !trimmedEmail && !trimmedContact) {
      setErrorMessage(
        "Please share an email or handle/link so I know how to connect with you.",
      );
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    const clientMetadata: Record<string, unknown> = {
      wantsToConnect,
      ...(trimmedName ? { name: trimmedName } : {}),
      ...(trimmedContact ? { contactLink: trimmedContact } : {}),
      userAgent: typeof window !== "undefined" ? window.navigator.userAgent : "",
      screenWidth: typeof window !== "undefined" ? window.innerWidth : 0,
      screenHeight: typeof window !== "undefined" ? window.innerHeight : 0,
      theme:
        typeof document !== "undefined"
          ? document.documentElement.getAttribute("data-theme") || "system"
          : "unknown",
    };

    try {
      const result = await addFeedbackAction({
        app: "home",
        rating,
        category: "general",
        feedback: feedback.trim() || null,
        email: wantsToConnect && trimmedEmail ? trimmedEmail : null,
        page_url:
          pageUrl ||
          (typeof window !== "undefined" ? window.location.pathname : "/"),
        metadata: clientMetadata,
        _hp: honeypot,
      });

      if (result.ok) {
        setIsSuccess(true);
        autoCloseTimerRef.current = setTimeout(() => {
          handleClose();
        }, 3200);
      } else {
        setErrorMessage(
          result.error || "Failed to submit feedback. Please try again.",
        );
      }
    } catch {
      setErrorMessage("Network error occurred. Please try again later.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className={styles.backdrop}
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="home-feedback-modal-title"
    >
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <div className={styles.headerLeft}>
            <div className={styles.iconWrapper}>
              <FeedbackIcon size={20} />
            </div>
            <div className={styles.headerTitles}>
              <h3 id="home-feedback-modal-title" className={styles.title}>
                Share Your Experience
              </h3>
              <span className={styles.subtitle}>
                Tell me what you think of md-rehman.dev or say hello
              </span>
            </div>
          </div>

          <div className={styles.headerRight}>
            <span className={styles.escBadge}>ESC</span>
            <button
              type="button"
              className={styles.closeButton}
              onClick={handleClose}
              aria-label="Close modal"
            >
              <CloseIcon size={18} />
            </button>
          </div>
        </div>

        {isSuccess ? (
          <div className={styles.successContainer}>
            <div className={styles.successIcon}>
              <CheckIcon size={28} />
            </div>
            <h4 className={styles.successTitle}>Thank You!</h4>
            <p className={styles.successMessage}>
              {wantsToConnect
                ? "Thanks for sharing your experience! I've received your details and would love to connect soon."
                : "Thanks for visiting md-rehman.dev and sharing your experience!"}
            </p>
            <button
              type="button"
              className={styles.cancelButton}
              onClick={handleClose}
              style={{ marginTop: 8 }}
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className={styles.body}>
              {errorMessage && (
                <div className={styles.errorBanner} role="alert">
                  <AlertCircleIcon size={16} />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* 1. Experience Star Rating (Required) */}
              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel}>
                  <span>
                    How was your experience?
                    <span className={styles.requiredMark}>*</span>
                  </span>
                </label>
                <div className={styles.starsRow}>
                  {[1, 2, 3, 4, 5].map((star) => {
                    const isFilled = (hoveredRating || rating) >= star;
                    return (
                      <button
                        key={star}
                        type="button"
                        className={`${styles.starButton} ${
                          isFilled ? styles.starFilled : ""
                        }`}
                        onMouseEnter={() => setHoveredRating(star)}
                        onMouseLeave={() => setHoveredRating(0)}
                        onClick={() => {
                          setRating(star);
                          if (errorMessage) setErrorMessage(null);
                        }}
                        aria-label={`${star} star${star > 1 ? "s" : ""}`}
                      >
                        <StarIcon size={26} filled={isFilled} />
                      </button>
                    );
                  })}
                </div>
                <span className={styles.ratingLabel}>
                  {RATING_LABELS[hoveredRating || rating] || ""}
                </span>
              </div>

              {/* 2. Visitor Thoughts / Experience (Optional) */}
              <div className={styles.fieldGroup}>
                <label
                  htmlFor="home-feedback-comments"
                  className={styles.fieldLabel}
                >
                  Thoughts or Impressions
                </label>
                <textarea
                  id="home-feedback-comments"
                  className={styles.textarea}
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  maxLength={MAX_FEEDBACK_CHARS}
                  placeholder="What stood out to you? Any thoughts on the projects, design, or anything else?"
                  rows={4}
                />
                <div className={styles.charCount}>
                  {feedback.length} / {MAX_FEEDBACK_CHARS}
                </div>
              </div>

              {/* 3. Want to Connect? */}
              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel}>
                  Would you like to connect?
                </label>
                <div className={styles.chipsRow}>
                  <button
                    type="button"
                    className={`${styles.chip} ${
                      !wantsToConnect ? styles.chipActive : ""
                    }`}
                    onClick={() => {
                      setWantsToConnect(false);
                      if (errorMessage) setErrorMessage(null);
                    }}
                  >
                    Just sharing
                  </button>
                  <button
                    type="button"
                    className={`${styles.chip} ${
                      wantsToConnect ? styles.chipActive : ""
                    }`}
                    onClick={() => {
                      setWantsToConnect(true);
                      if (errorMessage) setErrorMessage(null);
                    }}
                  >
                    Yes, let&apos;s connect
                  </button>
                </div>

                {wantsToConnect && (
                  <div className={styles.connectPanel}>
                    <div className={styles.connectRow}>
                      <div className={styles.subField}>
                        <label
                          htmlFor="home-feedback-name"
                          className={styles.subLabel}
                        >
                          Your name (optional)
                        </label>
                        <input
                          id="home-feedback-name"
                          type="text"
                          className={styles.input}
                          value={visitorName}
                          onChange={(e) => {
                            setVisitorName(e.target.value);
                            if (errorMessage) setErrorMessage(null);
                          }}
                          maxLength={120}
                          placeholder="Your name"
                        />
                      </div>

                      <div className={styles.subField}>
                        <label
                          htmlFor="home-feedback-email"
                          className={styles.subLabel}
                        >
                          Email (optional)
                        </label>
                        <input
                          id="home-feedback-email"
                          type="email"
                          className={styles.input}
                          value={email}
                          onChange={(e) => {
                            setEmail(e.target.value);
                            if (errorMessage) setErrorMessage(null);
                          }}
                          placeholder="you@example.com"
                        />
                      </div>
                    </div>

                    <div className={styles.subField}>
                      <label
                        htmlFor="home-feedback-contact"
                        className={styles.subLabel}
                      >
                        LinkedIn, X, or Website (optional)
                      </label>
                      <input
                        id="home-feedback-contact"
                        type="text"
                        className={styles.input}
                        value={contactLink}
                        onChange={(e) => {
                          setContactLink(e.target.value);
                          if (errorMessage) setErrorMessage(null);
                        }}
                        maxLength={250}
                        placeholder="linkedin.com/in/... or @handle"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Hidden Honeypot for Bot Mitigation */}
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

            <div className={styles.footer}>
              <button
                type="button"
                className={styles.cancelButton}
                onClick={handleClose}
                disabled={isSubmitting}
              >
                Cancel
              </button>
              <button
                type="submit"
                className={styles.submitButton}
                disabled={isSubmitting || rating === 0}
              >
                {isSubmitting ? (
                  <>
                    <span className={styles.spinner} />
                    <span>Submitting...</span>
                  </>
                ) : (
                  <>
                    <span>Submit</span>
                    <SendIcon size={14} />
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
