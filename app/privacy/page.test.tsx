import { renderToReadableStream } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { deliveryApiServes, publishedEntry, stubContentful } from "@/lib/test-utils/delivery-api";
import PrivacyPage from "./page";

// The page runs outside Next.js here, so the cache functions do nothing.
vi.mock("next/cache", () => ({ cacheTag: vi.fn(), cacheLife: vi.fn() }));

const LEGAL_FIELDS = {
  slug: "privacy",
  title: "Privacy policy",
  description: "What we collect.",
  lastUpdated: "2026-12-01",
  body: "We collect little.\n\n![A chart](https://images.ctfassets.net/space/asset/version/chart.png)",
};

stubContentful();

it("shows no image from the body of a legal page", async () => {
  deliveryApiServes({ legalDocument: { items: [publishedEntry("privacy", LEGAL_FIELDS)] } });

  const html = await new Response(await renderToReadableStream(await PrivacyPage())).text();

  expect(html).toContain("We collect little.");
  expect(html).not.toContain("images.ctfassets.net");
});
