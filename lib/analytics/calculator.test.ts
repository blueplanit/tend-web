import { afterEach, describe, expect, it, vi } from "vitest";
import { deploymentEnv, importWithEnv } from "../test-utils/import-with-env";

// The Amplitude SDK is faked, so a test sends no event.
const amplitude = vi.hoisted(() => ({ add: vi.fn(), init: vi.fn(), track: vi.fn() }));
vi.mock("@amplitude/analytics-browser", () => amplitude);

// Loads the analytics modules as the production site does, before they start.
async function unstartedPage() {
  const dataLayer: IArguments[] = [];
  vi.stubGlobal("window", {
    addEventListener: vi.fn(),
    location: { pathname: "/tools/debt-payoff-calculator", href: "https://tendfinance.co/tools/debt-payoff-calculator" },
    localStorage: { getItem: () => null },
    dataLayer,
  });
  vi.stubGlobal("document", { referrer: "" });
  const env = { ...deploymentEnv("production"), NEXT_PUBLIC_AMPLITUDE_API_KEY: "test-key" };
  const modules = await importWithEnv(env, async () => ({
    ...(await import("./amplitude")),
    ...(await import("./calculator")),
    ...(await import("./ga")),
  }));
  const gaEvents = () => dataLayer.map((entry) => [...entry]).filter(([command]) => command === "event");
  return { ...modules, gaEvents };
}

// Starts analytics as the production site does, on the calculator's page.
async function productionPage() {
  const gtag = vi.fn();
  vi.stubGlobal("window", {
    addEventListener: vi.fn(),
    location: { pathname: "/tools/debt-payoff-calculator" },
    gtag,
  });
  const env = { ...deploymentEnv("production"), NEXT_PUBLIC_AMPLITUDE_API_KEY: "test-key" };
  const { initAmplitude, trackCalculatorUsed } = await importWithEnv(env, async () => ({
    ...(await import("./amplitude")),
    ...(await import("./calculator")),
  }));
  initAmplitude();
  return { gtag, trackCalculatorUsed };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const PROPERTIES = { tool: "debt-payoff", current_page: "/tools/debt-payoff-calculator" };

describe("the calculator used event", () => {
  it("goes to Amplitude and GA4 with the tool key and the page only", async () => {
    const { gtag, trackCalculatorUsed } = await productionPage();

    trackCalculatorUsed("debt-payoff");

    expect(amplitude.track.mock.calls).toEqual([["Calculator Used", PROPERTIES]]);
    expect(gtag.mock.calls).toEqual([["event", "calculator_used", PROPERTIES]]);
  });

  it("drops an amount, a debt name or a count that a caller passes", async () => {
    const { gtag, trackCalculatorUsed } = await productionPage();

    // @ts-expect-error The function takes the tool key only. The type check fails if it takes more.
    trackCalculatorUsed("debt-payoff", { balance: 3180.5, name: "Visa", debts: 3 });

    expect(amplitude.track.mock.calls).toEqual([["Calculator Used", PROPERTIES]]);
    expect(gtag.mock.calls).toEqual([["event", "calculator_used", PROPERTIES]]);
  });

  it("waits for analytics when it comes first, and goes out once, after the page view", async () => {
    const { initAmplitude, initGa, trackGaPageView, trackCalculatorUsed, gaEvents } = await unstartedPage();

    trackCalculatorUsed("debt-payoff");
    expect(amplitude.track).not.toHaveBeenCalled();

    // React can run each start twice.
    for (let run = 0; run < 2; run++) {
      initAmplitude();
      initGa("G-TEST", false);
      trackGaPageView();
    }

    expect(amplitude.track.mock.calls).toEqual([["Calculator Used", PROPERTIES]]);
    expect(gaEvents()).toEqual([
      ["event", "page_view"],
      ["event", "calculator_used", PROPERTIES],
    ]);
  });
});
