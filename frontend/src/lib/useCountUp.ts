"use client";

import { createElement, Fragment, useEffect, useRef, useState } from "react";

export function useCountUp(target: number, durationMs: number = 650): number {
  const safeTarget = Number.isFinite(target) ? target : 0;
  const [value, setValue] = useState<number>(safeTarget);
  const previousRef = useRef<number | null>(null);

  useEffect(() => {
    if (!Number.isFinite(target)) {
      previousRef.current = 0;
      setValue(0);
      return;
    }

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reducedMotion || durationMs <= 0) {
      previousRef.current = target;
      setValue(target);
      return;
    }

    const startValue = previousRef.current ?? 0;
    if (startValue === target) {
      setValue(target);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, Math.max(0, elapsed / durationMs));
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = startValue + (target - startValue) * eased;

      previousRef.current = current;
      setValue(current);

      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        previousRef.current = target;
        setValue(target);
      }
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [target, durationMs]);

  return value;
}

export function CountUpNumber({
  value,
  decimals = 0,
  durationMs = 650,
  suffix = "",
  commaDecimal = false,
}: {
  value: number;
  decimals?: number;
  durationMs?: number;
  suffix?: string;
  commaDecimal?: boolean;
}) {
  const animated = useCountUp(value, durationMs);
  const safe = Number.isFinite(animated) ? animated : 0;
  const fixed = safe.toFixed(decimals);
  const formatted = commaDecimal ? fixed.replace(".", ",") : fixed;

  return createElement(Fragment, null, `${formatted}${suffix}`);
}
