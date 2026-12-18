"use client";

import { useLayoutEffect, useRef } from "react";

export interface SlidingUnderlineProps {
  containerRef: React.RefObject<HTMLElement | null>;
  activeKey: string;
  className?: string;
}

function escapeSelectorValue(value: string): string {
  if (typeof CSS !== "undefined" && typeof CSS.escape === "function") {
    return CSS.escape(value);
  }
  return value.replace(/["\\]/g, "\\$&");
}

/**
 * Renders a GPU-composited sliding underline aligned to `[data-tab-key]` inside `containerRef`.
 */
export function SlidingUnderline({
  containerRef,
  activeKey,
  className,
}: SlidingUnderlineProps) {
  const indicatorRef = useRef<HTMLSpanElement | null>(null);
  const hasMeasuredRef = useRef(false);

  useLayoutEffect(() => {
    const container = containerRef.current;
    const indicator = indicatorRef.current;
    if (!container || !indicator) return;

    const selector = `[data-tab-key="${escapeSelectorValue(activeKey)}"]`;

    const measure = () => {
      const target = container.querySelector<HTMLElement>(selector);
      if (!target) {
        indicator.style.opacity = "0";
        return;
      }

      const containerRect = container.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      const left =
        targetRect.left - containerRect.left - container.clientLeft + container.scrollLeft;
      const width = targetRect.width;

      if (!hasMeasuredRef.current) {
        // Skip gliding from 0px on initial mount so SSR hydration paints directly in place.
        indicator.style.transition = "none";
        hasMeasuredRef.current = true;
      } else {
        indicator.style.transition =
          "transform 240ms var(--ease-editorial), opacity 160ms var(--ease-editorial)";
      }

      indicator.style.transform = `translate3d(${left}px, 0, 0) scaleX(${width})`;
      indicator.style.opacity = width > 0 ? "1" : "0";
    };

    measure();

    if (typeof ResizeObserver === "undefined") {
      return;
    }

    const observer = new ResizeObserver(() => {
      measure();
    });
    observer.observe(container);

    const activeTarget = container.querySelector<HTMLElement>(selector);
    if (activeTarget) {
      observer.observe(activeTarget);
    }

    return () => {
      observer.disconnect();
    };
  }, [containerRef, activeKey]);

  return (
    <span
      ref={indicatorRef}
      aria-hidden="true"
      className={className ? `bg-accent opacity-0 ${className}` : "bg-accent opacity-0"}
      style={{
        position: "absolute",
        bottom: "-1px",
        left: 0,
        height: "2px",
        width: "1px",
        pointerEvents: "none",
        transformOrigin: "left center",
        willChange: "transform, opacity",
      }}
    />
  );
}
