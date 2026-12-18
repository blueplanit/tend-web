import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HowItWorks } from "./sections";

function steps(count: number) {
  return Array.from({ length: count }, (_, i) => ({ title: `Step ${i + 1}`, body: "Body." }));
}

describe("HowItWorks", () => {
  it("shows four steps in a 2 × 2 grid", () => {
    const html = renderToStaticMarkup(HowItWorks({ howItWorks: { heading: "How", steps: steps(4) } }));
    expect(html).toContain("md:grid-cols-2");
    expect(html).not.toContain("md:grid-cols-3");
  });

  it.each([1, 2, 3, 5])("keeps three columns for %i steps", (count) => {
    const html = renderToStaticMarkup(HowItWorks({ howItWorks: { heading: "How", steps: steps(count) } }));
    expect(html).toContain("md:grid-cols-3");
  });
});
