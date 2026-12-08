"use client";

import React, { useState } from "react";
import { usePathname } from "next/navigation";
import { FeedbackIcon } from "../icons";
import { GlassFeedbackModal } from "./GlassFeedbackModal";
import styles from "./GlassFeedback.module.css";

export function GlassFeedbackWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const pathname = usePathname();

  return (
    <>
      <button
        type="button"
        className={styles.fab}
        onClick={() => setIsOpen(true)}
        aria-label="Share your experience"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        title="Share your experience"
      >
        <span className={styles.fabIcon}>
          <FeedbackIcon size={18} />
        </span>
        <span className={styles.fabLabel}>Feedback</span>
      </button>

      <GlassFeedbackModal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        pageUrl={pathname}
      />
    </>
  );
}
