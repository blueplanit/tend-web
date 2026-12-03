import type { EventKey, EventProperties } from "./analytics/events";
import type { Attribution } from "./analytics/attribution";
import { storeDestination, withStoreAttribution } from "./analytics/store-attribution";
import { APPLE_PROVIDER_TOKEN, WAITLIST_PLATFORM_FIELD, type BetaPlatform } from "./site";

export type BetaButtonLocation = "hero" | "beta_section";

// The name of each platform. The button labels use it.
// It is also the option text in the Waitlist form. Google ignores a prefill that does not match exactly.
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
  waitlistFormUrl: string | null;
  attribution: Attribution | null;
};

// A store link wins over the Waitlist. The Waitlist wins over "Coming soon".
export function betaButtonAction({
  platform,
  location,
  storeLink,
  waitlistFormUrl,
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

  const href = waitlistLink(waitlistFormUrl, platform);
  if (href) {
    return { kind: "waitlist", href, event: "waitlistClicked", properties: { platform, location } };
  }

  return {
    kind: "coming_soon",
    event: "betaButtonClicked",
    properties: { platform, location, available: false },
  };
}

// The form URL with the platform filled in. It is null when the URL is blank, malformed or not https.
// A bad setting in Vercel then shows "Coming soon" and cannot break the page.
function waitlistLink(formUrl: string | null, platform: BetaPlatform): string | null {
  let url: URL;
  try {
    url = new URL(formUrl ?? "");
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  url.searchParams.set("usp", "pp_url");
  url.searchParams.set(WAITLIST_PLATFORM_FIELD, PLATFORM_NAME[platform]);
  return url.toString();
}
