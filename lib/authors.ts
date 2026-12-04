// The allowed Author names of a Blog Post. An Author is a Founder, a pen name for a
// real Founder, or "The Tend team". Never an invented person.
// Contentful checks the same list: contentful/migrations/007-blog-post-author.cjs.
// To add a name, add it here and in a new migration. See README "Add an Author".
export const TEND_TEAM_AUTHOR = "The Tend team";

export const AUTHOR_NAMES = [TEND_TEAM_AUTHOR] as const;

export type AuthorName = (typeof AUTHOR_NAMES)[number];
