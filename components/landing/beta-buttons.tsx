"use client";

import { useState, useSyncExternalStore } from "react";
import { EVENTS, trackEvent } from "@/lib/analytics/events";
import { getAttribution } from "@/lib/analytics/attribution-store";
import { betaButtonAction, PLATFORM_NAME, type BetaButtonLocation } from "@/lib/beta-button";
import { BETA_LINKS, WAITLIST_LINKS, type BetaPlatform } from "@/lib/site";

const PLATFORMS: BetaPlatform[] = ["android", "ios"];

type Props = {
  location: BetaButtonLocation;
  tone?: "light" | "dark";
  comingSoonNotice: string;
  // Shorter labels, for a narrow space. Screen readers still read the full label.
  isCompact?: boolean;
};

// The saved source changes only on a full page load, so nothing needs to subscribe.
const noSubscription = () => () => {};

// betaButtonAction decides what each button does and which event its click sends:
// - A store link opens the store and sends store_click.
// - Without one, the platform's Waitlist form opens in a new tab and sends waitlist_click.
// - Without a Waitlist, "Coming soon" sends beta_button_click. That measures demand only.
export function BetaButtons({ location, tone = "light", comingSoonNotice, isCompact = false }: Props) {
  const [showNotice, setShowNotice] = useState(false);
  // The server has no saved source, so its links carry none. The browser adds it after load.
  const attribution = useSyncExternalStore(noSubscription, getAttribution, () => null);

  const buttonClass =
    tone === "light"
      ? "bg-leaf text-white hover:bg-leaf-dark focus-visible:outline-leaf"
      : "bg-white text-ink hover:bg-mist focus-visible:outline-white";
  const tagClass =
    tone === "light" ? "bg-white/15 text-white" : "bg-garden text-leaf";

  const join = isCompact ? <span className="sr-only">Join the </span> : "Join the ";

  return (
    <div>
      <div className={isCompact ? "flex flex-wrap gap-2.5" : "flex flex-col gap-3 sm:flex-row"}>
        {PLATFORMS.map((key) => {
          const name = PLATFORM_NAME[key];
          const action = betaButtonAction({
            platform: key,
            location,
            storeLink: BETA_LINKS[key],
            waitlistLink: WAITLIST_LINKS[key],
            attribution,
          });
          const track = () => trackEvent(EVENTS[action.event], action.properties);
          const className = `inline-flex min-h-12 cursor-pointer items-center justify-center gap-3 rounded-full ${isCompact ? "px-5" : "px-6"} py-3 text-base font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${buttonClass}`;

          if (action.kind === "store") {
            // The href itself carries the source. So a link opened in a new tab keeps it.
            // A copied link keeps it too. Only a click sends store_click.
            return (
              <a key={key} href={action.href} className={className} onClick={track}>
                {join}
                {name} beta
              </a>
            );
          }

          if (action.kind === "waitlist") {
            return (
              <a
                key={key}
                href={action.href}
                target="_blank"
                rel="noopener"
                className={className}
                onClick={track}
              >
                {join}
                {name} waitlist
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            );
          }

          return (
            <button
              key={key}
              type="button"
              className={className}
              onClick={() => {
                track();
                setShowNotice(true);
              }}
            >
              {name} beta
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${tagClass}`}
              >
                Coming soon
              </span>
            </button>
          );
        })}
      </div>
      <p
        role="status"
        className={`text-sm ${isCompact ? (showNotice ? "mt-3" : "") : "mt-3 min-h-6"} ${tone === "light" ? "text-muted" : "text-white/85"}`}
      >
        {showNotice ? comingSoonNotice : ""}
      </p>
    </div>
  );
}
