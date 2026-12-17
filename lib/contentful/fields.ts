import { z } from "zod";

// Field rules that more than one content type shares.

// Lowercase letters and digits, in words joined by single hyphens.
// The blogPost, keywordPage and toolPage migrations set the same rule in Contentful.
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const slugSchema = z
  .string()
  .regex(SLUG_PATTERN, "Use lowercase letters, digits and single hyphens.");

// Contentful stores a date-only field as YYYY-MM-DD. A value can also carry a time.
export const contentfulDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}/)
  .transform((value) => value.slice(0, 10));
