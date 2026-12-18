"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { navigationType } from "@/lib/analytics/attribution-store";
import { trackCalculatorUsed } from "@/lib/analytics/calculator";
import type { ToolKey } from "@/lib/tool-pages";

// The parts that every calculator shares: the month that its plan starts from, and the count
// of one use for each page view.

// The reader's own month, as YYYY-MM.
function browserMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

const noSubscription = () => () => {};

// The month of the server render, as YYYY-MM, in the HTML. The browser then uses its own month.
export function useMonth(serverMonth: string) {
  return useSyncExternalStore(noSubscription, browserMonth, () => serverMonth);
}

// Returns the function that counts a use. The first change to an input counts as one use for
// each page view. The event carries the tool key only.
export function useCountUse(tool: ToolKey) {
  const isCounted = useRef(false);
  const hasStarted = useRef(false);

  // Next.js keeps this component, hidden, after the reader goes to another page of the site.
  // The cleanup runs when the reader leaves. The next visit is a new page view. An effect
  // that resets on arrival would run after an early edit counts, and count it twice.
  useEffect(() => {
    hasStarted.current = true;
    return () => {
      isCounted.current = false;
    };
  }, []);

  return function countUse() {
    if (isCounted.current) return;
    // After Back or a reload, the browser can restore an input before React starts. That is
    // no action of the reader, and an early edit looks the same. So neither counts there.
    if (!hasStarted.current && navigationType() !== "navigate") return;
    isCounted.current = true;
    trackCalculatorUsed(tool);
  };
}
