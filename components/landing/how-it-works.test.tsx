import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HowItWorks } from "./sections";

function render(stepCount: number) {
  const steps = Array.from({ length: stepCount }, (_, i) => ({ title: `Step ${i + 1}`, body: "Body." }));
  return renderToStaticMarkup(HowItWorks({ howItWorks: { heading: "How", steps } }));
}

describe("HowItWorks", () => {
  it("shows four steps in a 2 × 2 grid", () => {
    const html = render(4);
    expect(html).toContain("md:grid-cols-2");
    expect(html).not.toContain("md:grid-cols-3");
  });

  it.each([1, 2, 3, 5])("keeps three columns for %i steps", (stepCount) => {
    expect(render(stepCount)).toContain("md:grid-cols-3");
  });
});
