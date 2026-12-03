export const SITE_NAME = "Tend";
export const COMPANY_NAME = "Blue Planit LLC";

// The domain is not set yet (BP-1351). Set NEXT_PUBLIC_SITE_URL in Vercel when it is.
// An empty value also gives the Vercel URL. An empty value cannot break the build.
export const DEFAULT_SITE_URL = "https://tend-web-eight.vercel.app";
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL?.trim() || DEFAULT_SITE_URL;

export const FEEDBACK_EMAIL = "admin@blueplanit.co";

export type BetaPlatform = "android" | "ios";

// The beta install links. null shows "Coming soon". Set each one in Vercel, then redeploy.
// README.md, "Store links", says which link to use.
export const BETA_LINKS: Record<BetaPlatform, string | null> = {
  android: process.env.NEXT_PUBLIC_ANDROID_STORE_URL || null,
  ios: process.env.NEXT_PUBLIC_IOS_STORE_URL || null,
};

// The Waitlist URL. A button with no store link opens it. null shows "Coming soon".
// README.md, "Waitlist form", says how to build the form and set this.
export const WAITLIST_FORM_URL = process.env.NEXT_PUBLIC_WAITLIST_FORM_URL?.trim() || null;

// The ID of the platform question in the Waitlist form. The button fills in the platform.
// Copy it from the form's "Get pre-filled link". A new form has a new ID.
// TODO(BP-1371): replace the placeholder with the real ID before the merge.
export const WAITLIST_PLATFORM_FIELD = "entry.0000000000";

// Our provider token (pt) from App Store Connect. An App Store link gets the App Store
// label only when it is set. docs/app-store-reporting.md says how Apple reports labels.
export const APPLE_PROVIDER_TOKEN = process.env.NEXT_PUBLIC_APPLE_PROVIDER_TOKEN?.trim() || null;

// Analytics and indexing run on the production deployment only.
// Vercel sets VERCEL_ENV, and exposes it to the browser as NEXT_PUBLIC_VERCEL_ENV.
export const IS_PRODUCTION_DEPLOYMENT =
  (process.env.VERCEL_ENV ?? process.env.NEXT_PUBLIC_VERCEL_ENV) === "production";

// Set NEXT_PUBLIC_ANALYTICS_LOCAL=true in .env.local to test analytics on your machine.
// GA4 then runs in debug mode, so test events show in DebugView.
export const IS_LOCAL_ANALYTICS_TEST =
  !IS_PRODUCTION_DEPLOYMENT && process.env.NEXT_PUBLIC_ANALYTICS_LOCAL === "true";

export const ANALYTICS_ENABLED = IS_PRODUCTION_DEPLOYMENT || IS_LOCAL_ANALYTICS_TEST;
