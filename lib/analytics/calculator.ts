"use client";

import type { ToolKey } from "@/lib/tool-pages";
import { EVENTS, trackEvent } from "./events";

// Counts one use of a calculator. It takes the tool key only, so no amount, debt name or
// count of debts can reach analytics.
export function trackCalculatorUsed(tool: ToolKey) {
  trackEvent(EVENTS.calculatorUsed, { tool });
}
