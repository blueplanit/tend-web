"use client";

import { trackAmplitude } from "./amplitude";
import { trackGa } from "./ga";

// One event, two names: Amplitude uses Title Case, GA4 uses snake_case.
// Each tool adds the attribution fields to every event. See ./attribution.ts.
export const EVENTS = {
  // A click on a "Coming soon" button: no store link and no Waitlist. It measures demand only.
  betaButtonClicked: {
    amplitude: "Beta Button Clicked",
    ga: "beta_button_click",
  },
  // A click that leaves the site for Google Play, TestFlight or the App Store.
  // destination names the store: play_store, testflight or app_store.
  storeClicked: {
    amplitude: "Store Clicked",
    ga: "store_click",
  },
  // A click that opens the Waitlist in a new tab. The site cannot see a submit.
  waitlistClicked: {
    amplitude: "Waitlist Clicked",
    ga: "waitlist_click",
  },
  // The reader's first change to an input of a calculator, once per page view. It carries the
  // tool key only. Send it with trackCalculatorUsed in ./calculator.ts, so no amount can reach it.
  calculatorUsed: {
    amplitude: "Calculator Used",
    ga: "calculator_used",
  },
} as const;

export type EventKey = keyof typeof EVENTS;

export type EventProperties = Record<string, string | number | boolean>;

// Sends one event to Amplitude and to GA4. Each tool is off when its key is missing.
// An event that comes before a tool has started waits for it.
// current_page is the page that sends the event. The landing pages are attribution fields.
export function trackEvent(
  event: (typeof EVENTS)[keyof typeof EVENTS],
  properties?: EventProperties,
) {
  const withPage = { ...properties, current_page: window.location.pathname };
  trackAmplitude(event.amplitude, withPage);
  trackGa(event.ga, withPage);
}
