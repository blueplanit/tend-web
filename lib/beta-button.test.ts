import { describe, expect, it } from "vitest";
import { captureAttribution } from "./analytics/attribution";
import { betaButtonAction, type BetaButtonAction } from "./beta-button";
import { WAITLIST_PLATFORM_FIELD } from "./site";

const FORM = "https://docs.google.com/forms/d/e/1FAIpQLSexample/viewform";
const TESTFLIGHT = "https://testflight.apple.com/join/abc";
const PLAY = "https://play.google.com/store/apps/details?id=com.blueplanit.tend";

// The link of a store or waitlist button. A "Coming soon" button has none.
function hrefOf(action: BetaButtonAction) {
  if (action.kind === "coming_soon") throw new Error("A coming soon button has no link");
  return new URL(action.href);
}

describe("a beta button with a store link", () => {
  it("opens the store, not the waitlist, and sends store_click with the Destination", () => {
    const action = betaButtonAction({
      platform: "ios",
      location: "hero",
      storeLink: TESTFLIGHT,
      waitlistFormUrl: FORM,
      attribution: null,
    });

    expect(action).toEqual({
      kind: "store",
      href: TESTFLIGHT,
      event: "storeClicked",
      properties: { platform: "ios", location: "hero", destination: "testflight" },
    });
  });

  it("carries the visitor's Source to the store, when a waitlist form is also set", () => {
    const { attribution } = captureAttribution(
      { href: "https://tend.example/?utm_source=reddit&utm_medium=social", referrer: "" },
      null,
    );

    const action = betaButtonAction({
      platform: "android",
      location: "beta_section",
      storeLink: PLAY,
      waitlistFormUrl: FORM,
      attribution,
    });

    expect(action.kind).toBe("store");
    expect(action.properties).toEqual({
      platform: "android",
      location: "beta_section",
      destination: "play_store",
    });
    expect(hrefOf(action).searchParams.get("referrer")).toContain("utm_source=reddit");
  });
});

describe("a beta button with no store link and a waitlist form", () => {
  it("opens the waitlist with the platform filled in", () => {
    const action = betaButtonAction({
      platform: "android",
      location: "hero",
      storeLink: null,
      waitlistFormUrl: FORM,
      attribution: null,
    });

    expect(action.kind).toBe("waitlist");
    const url = hrefOf(action);
    expect(url.origin + url.pathname).toBe(FORM);
    expect(url.searchParams.get("usp")).toBe("pp_url");
    expect(url.searchParams.get(WAITLIST_PLATFORM_FIELD)).toBe("Android");
    expect(action.event).toBe("waitlistClicked");
    expect(action.properties).toEqual({ platform: "android", location: "hero" });
  });

  it("fills in iPhone for the iPhone button", () => {
    const action = betaButtonAction({
      platform: "ios",
      location: "beta_section",
      storeLink: null,
      waitlistFormUrl: FORM,
      attribution: null,
    });

    const url = hrefOf(action);
    expect(url.searchParams.get(WAITLIST_PLATFORM_FIELD)).toBe("iPhone");
    expect(action.properties).toEqual({ platform: "ios", location: "beta_section" });
  });
});

describe("a waitlist form URL with its own query string", () => {
  it("keeps its parameters and adds the platform", () => {
    const action = betaButtonAction({
      platform: "android",
      location: "hero",
      storeLink: null,
      waitlistFormUrl: `${FORM}?hl=en`,
      attribution: null,
    });

    const url = hrefOf(action);
    expect(url.searchParams.get("hl")).toBe("en");
    expect(url.searchParams.get(WAITLIST_PLATFORM_FIELD)).toBe("Android");
  });
});

describe("a beta button with no store link and no waitlist form", () => {
  it("shows coming soon and counts the click as demand", () => {
    const action = betaButtonAction({
      platform: "android",
      location: "hero",
      storeLink: null,
      waitlistFormUrl: null,
      attribution: null,
    });

    expect(action).toEqual({
      kind: "coming_soon",
      event: "betaButtonClicked",
      properties: { platform: "android", location: "hero", available: false },
    });
  });

  it("treats a blank form URL as no form", () => {
    const action = betaButtonAction({
      platform: "ios",
      location: "beta_section",
      storeLink: null,
      waitlistFormUrl: "   ",
      attribution: null,
    });

    expect(action.kind).toBe("coming_soon");
  });

  it.each([
    ["an empty", ""],
    ["a malformed", "forms.gle/not a url"],
    ["a non-https", "javascript:alert(1)"],
  ])("treats %s form URL as no form, so the page still renders", (_, waitlistFormUrl) => {
    const action = betaButtonAction({
      platform: "android",
      location: "hero",
      storeLink: null,
      waitlistFormUrl,
      attribution: null,
    });

    expect(action.kind).toBe("coming_soon");
  });
});
