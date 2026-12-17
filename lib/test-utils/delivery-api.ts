import { afterEach, beforeEach, vi } from "vitest";
import type { ContentType } from "../contentful/delivery";

type Entry = { sys: { id: string; updatedAt: string }; fields: Record<string, unknown> };
type Answer = { items: Entry[]; includes?: { Asset?: unknown[] } };

export function publishedEntry(id: string, fields: Record<string, unknown>): Entry {
  return { sys: { id, updatedAt: "2026-12-17T12:00:00Z" }, fields };
}

// Fakes the Delivery API at the HTTP level. Each content type gets its answer, or an HTTP
// error status. A content type with no answer has no published entry. As in the real API,
// an entry holds only the fields that the read selects.
export function deliveryApiServes(answers: Partial<Record<ContentType, Answer | number>>) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: URL) => {
      const answer = answers[url.searchParams.get("content_type") as ContentType] ?? { items: [] };
      if (typeof answer === "number") return Response.json({}, { status: answer });
      const selected = url.searchParams.get("select")?.split(",");
      const items = answer.items.map(({ sys, fields }) => ({
        sys,
        fields: Object.fromEntries(
          Object.entries(fields).filter(([name]) => !selected || selected.includes(`fields.${name}`)),
        ),
      }));
      return Response.json({ ...answer, items });
    }),
  );
}

// Sets the Contentful variables and silences console.error for each test, then restores both.
export function stubContentful() {
  beforeEach(() => {
    vi.stubEnv("CONTENTFUL_SPACE_ID", "space");
    vi.stubEnv("CONTENTFUL_DELIVERY_TOKEN", "token");
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });
}
