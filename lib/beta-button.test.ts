import { describe, expect, it } from "vitest";
import { captureAttribution } from "./analytics/attribution";
import { betaButtonAction, type BetaButtonAction } from "./beta-button";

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
      waitlistLink: FORM,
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
      waitlistLink: FORM,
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
  it("opens its platform's own waitlist form as it is, with no prefill", () => {
    const action = betaButtonAction({
      platform: "android",
      location: "hero",
      storeLink: null,
      waitlistLink: FORM,
      attribution: null,
    });

    expect(action).toEqual({
      kind: "waitlist",
      href: FORM,
      event: "waitlistClicked",
      properties: { platform: "android", location: "hero" },
    });
  });

  it("keeps the form URL's own query string", () => {
    const action = betaButtonAction({
      platform: "ios",
      location: "beta_section",
      storeLink: null,
      waitlistLink: `${FORM}?hl=en`,
      attribution: null,
    });

    expect(hrefOf(action).toString()).toBe(`${FORM}?hl=en`);
    expect(action.properties).toEqual({ platform: "ios", location: "beta_section" });
  });
});

describe("a beta button with no store link and no waitlist form", () => {
  it("shows coming soon and counts the click as demand", () => {
    const action = betaButtonAction({
      platform: "android",
      location: "hero",
      storeLink: null,
      waitlistLink: null,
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
      waitlistLink: "   ",
      attribution: null,
    });

    expect(action.kind).toBe("coming_soon");
  });

  it.each([
    ["an empty", ""],
    ["a malformed", "forms.gle/not a url"],
    ["a non-https", "javascript:alert(1)"],
  ])("treats %s form URL as no form, so the page still renders", (_, waitlistLink) => {
    const action = betaButtonAction({
      platform: "android",
      location: "hero",
      storeLink: null,
      waitlistLink,
      attribution: null,
    });

    expect(action.kind).toBe("coming_soon");
  });
});
