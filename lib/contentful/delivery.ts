// Reads published entries from the Contentful Delivery API with plain fetch.
// The page readers cache each read with "use cache". The webhook reads uncached.
// See docs/adr/0001-contentful-content.md, docs/adr/0002-blog-posts.md
// and asv2-web docs/adr/0003-contentful-delivery-quota.md for the caching design.

export const CONTENT_TYPES = {
  pageCopy: "pageCopy",
  legalDocument: "legalDocument",
  blogPost: "blogPost",
  keywordPage: "keywordPage",
  toolPage: "toolPage",
} as const;

export type ContentType = (typeof CONTENT_TYPES)[keyof typeof CONTENT_TYPES];

// The cacheLife profile for Contentful reads (next.config.ts). The webhook delivers
// content in seconds. This window only catches a webhook that failed.
export const CONTENTFUL_CACHE_PROFILE = "contentful";

const LOCALE = "en-US";

// One tag per entry. The webhook expires the tag of the entry that changed.
export function contentTag(contentType: ContentType, key: string) {
  return `${contentTypeTag(contentType)}:${key}`;
}

// One tag for every read of a content type. The webhook expires it when a payload
// names no single entry, such as a removal.
export function contentTypeTag(contentType: ContentType) {
  return `contentful:${contentType}`;
}

// A published entry. A field that links an asset holds the linked asset, when the
// Delivery API includes it. An asset that is not published stays a link.
export type DeliveredEntry = {
  id: string;
  updatedAt: string;
  fields: Record<string, unknown>;
};

type CdaEntry = {
  sys: { id: string; updatedAt: string };
  fields: Record<string, unknown>;
};

type CdaAsset = { sys: { id: string }; fields: Record<string, unknown> };

type CdaCollection = { items: CdaEntry[]; includes?: { Asset?: CdaAsset[] } };

function config() {
  const spaceId = process.env.CONTENTFUL_SPACE_ID;
  const token = process.env.CONTENTFUL_DELIVERY_TOKEN;
  if (!spaceId || !token) {
    throw new Error("Set CONTENTFUL_SPACE_ID and CONTENTFUL_DELIVERY_TOKEN.");
  }
  return { spaceId, token };
}

// Reads one page of published entries. The Delivery API includes linked assets
// one level deep by default, so every read can resolve a linked asset.
async function getEntries(
  contentType: ContentType,
  params: Record<string, string>,
  signal: AbortSignal,
): Promise<DeliveredEntry[]> {
  const { spaceId, token } = config();
  const url = new URL(`https://cdn.contentful.com/spaces/${spaceId}/environments/master/entries`);
  url.searchParams.set("locale", LOCALE);
  url.searchParams.set("content_type", contentType);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);

  const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, signal });
  if (!response.ok) {
    throw new Error(`Contentful ${contentType} read failed: HTTP ${response.status}`);
  }
  const body = (await response.json()) as CdaCollection;
  const assets = new Map((body.includes?.Asset ?? []).map((asset) => [asset.sys.id, asset]));
  return body.items.map((item) => toEntry(item, assets));
}

function toEntry(item: CdaEntry, assets: Map<string, CdaAsset>): DeliveredEntry {
  const fields = Object.fromEntries(
    Object.entries(item.fields).map(([name, value]) => [name, resolveAsset(value, assets)]),
  );
  return { id: item.sys.id, updatedAt: item.sys.updatedAt, fields };
}

function resolveAsset(value: unknown, assets: Map<string, CdaAsset>): unknown {
  const sys = (value as { sys?: { type?: string; linkType?: string; id?: string } } | null)?.sys;
  if (sys?.type !== "Link" || sys.linkType !== "Asset" || !sys.id) return value;
  return assets.get(sys.id) ?? value;
}

// Names one entry by a unique field. A page reader and the webhook pass the same
// lookup, so both read the same Delivery API URL and see the same cached response.
export type EntryLookup = { contentType: ContentType; field: string; value: string };

// A stalled read fails after this time. A reader then uses its failure path.
const READ_TIMEOUT_MS = 10_000;

// Returns the one published entry that matches the lookup, or null.
// The signal aborts both the request and the body read.
export async function findEntry(
  { contentType, field, value }: EntryLookup,
  signal: AbortSignal = AbortSignal.timeout(READ_TIMEOUT_MS),
): Promise<DeliveredEntry | null> {
  const [entry] = await getEntries(contentType, { [`fields.${field}`]: value, limit: "1" }, signal);
  return entry ?? null;
}

// Returns every published entry of a content type, up to the Delivery API page limit.
// `select` names the fields to read, and `order` sorts the entries.
export async function findEntries(
  contentType: ContentType,
  { select, order }: { select: string[]; order: string },
  signal: AbortSignal = AbortSignal.timeout(READ_TIMEOUT_MS),
): Promise<DeliveredEntry[]> {
  return getEntries(contentType, { select: select.join(","), order, limit: "1000" }, signal);
}

// Returns the published entry with this ID, or null. The webhook uses it to see
// whether a removed entry is still served. A removal payload names no other field.
export async function findEntryById(
  contentType: ContentType,
  id: string,
  signal: AbortSignal = AbortSignal.timeout(READ_TIMEOUT_MS),
): Promise<DeliveredEntry | null> {
  const [entry] = await getEntries(contentType, { "sys.id": id, limit: "1" }, signal);
  return entry ?? null;
}
