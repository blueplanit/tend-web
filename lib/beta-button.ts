import type { EventKey, EventProperties } from "./analytics/events";
import type { Attribution } from "./analytics/attribution";
import { storeDestination, withStoreAttribution } from "./analytics/store-attribution";
import { APPLE_PROVIDER_TOKEN, type BetaPlatform } from "./site";

// Where a beta button sits. A Keyword Page sends keyword_page from both of its buttons,
// so reports count its clicks apart from the home page. A Tool Page sends tool_page.
export type BetaButtonLocation = "hero" | "beta_section" | "keyword_page" | "tool_page";

// The name of each platform. The button labels use it.
export const PLATFORM_NAME: Record<BetaPlatform, string> = {
  android: "Android",
  ios: "iPhone",
};

// What one beta button does, and the event its click sends.
export type BetaButtonAction =
  | { kind: "store"; href: string; event: EventKey; properties: EventProperties }
  | { kind: "waitlist"; href: string; event: EventKey; properties: EventProperties }
  | { kind: "coming_soon"; event: EventKey; properties: EventProperties };

export type BetaButtonInput = {
  platform: BetaPlatform;
  location: BetaButtonLocation;
  storeLink: string | null;
  // The Waitlist form of this platform. Each platform has its own form.
  waitlistLink: string | null;
  attribution: Attribution | null;
};

// A store link wins over the Waitlist. The Waitlist wins over "Coming soon".
export function betaButtonAction({
  platform,
  location,
  storeLink,
  waitlistLink,
  attribution,
}: BetaButtonInput): BetaButtonAction {
  if (storeLink) {
    // destination keeps TestFlight and App Store clicks apart.
    const destination = storeDestination(storeLink);
    return {
      kind: "store",
      href: withStoreAttribution(storeLink, attribution, APPLE_PROVIDER_TOKEN),
      event: "storeClicked",
      properties: { platform, location, ...(destination ? { destination } : {}) },
    };
  }

  const href = safeWaitlistLink(waitlistLink);
  if (href) {
    return { kind: "waitlist", href, event: "waitlistClicked", properties: { platform, location } };
  }

  return {
    kind: "coming_soon",
    event: "betaButtonClicked",
    properties: { platform, location, available: false },
  };
}

// The form URL as it is. It is null when the URL is blank, malformed or not https.
// A bad setting in Vercel then shows "Coming soon" and cannot break the page.
function safeWaitlistLink(formUrl: string | null): string | null {
  try {
    const url = new URL(formUrl ?? "");
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}
