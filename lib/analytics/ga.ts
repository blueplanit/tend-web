"use client";

import { referrerForGa } from "./attribution";
import { getAttributionParams } from "./attribution-store";
import { pageLocationForGa } from "./page-url";
import { safely } from "./safely";

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

let initialized = false;
let previousLocation: string | undefined;
// The events that came before GA4 started. They go out after the first page view.
let waitingEvents: [name: string, properties: Record<string, unknown>][] = [];

// Queues the GA4 setup. gtag.js reads the queue when it loads.
// The attribution fields go out with every event.
// GA4's own page view records the full URL and referrer, so it is off. trackGaPageView
// sends a clean one instead.
export function initGa(measurementId: string, debug: boolean) {
  if (initialized) return;
  safely("GA4 init", () => {
    const dataLayer = (window.dataLayer ??= []);
    // gtag.js reads an arguments object from the queue, not an array.
    window.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      dataLayer.push(arguments);
    };
    window.gtag("js", new Date());
    window.gtag("set", getAttributionParams());
    window.gtag("config", measurementId, { send_page_view: false, ...(debug ? { debug_mode: true } : {}) });
    initialized = true;
  });
}

// Sends one page view with a clean page location and referrer. Every later event on
// the page reuses them. GA4's enhanced measurement setting "Page changes based on
// browser history events" must be off, or GA4 counts in-app page changes twice.
// A second call for the same page sends nothing. React runs each effect twice in
// development, and a repeated effect must not count one page view twice.
export function trackGaPageView() {
  if (!initialized) return;
  safely("GA4 page view", () => {
    const location = pageLocationForGa(window.location.href);
    if (location === previousLocation) return;
    // After a page change inside the site, the referrer is the previous clean page location.
    const referrer = previousLocation ?? referrerForGa(document.referrer, window.location.href);
    window.gtag?.("set", { page_location: location, page_referrer: referrer });
    window.gtag?.("event", "page_view");
    previousLocation = location;
  });
  const events = waitingEvents;
  waitingEvents = [];
  for (const event of events) trackGa(...event);
}

// Sends one event to GA4, or keeps it until GA4 starts. Where GA4 is off, it never goes out.
export function trackGa(name: string, properties: Record<string, unknown>) {
  const { gtag } = window;
  if (!gtag) {
    waitingEvents.push([name, properties]);
    return;
  }
  safely(`GA4 track ${name}`, () => gtag("event", name, properties));
}
