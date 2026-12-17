// The images that a Blog Post body shows. Contentful hosts and resizes them.

const IMAGE_HOST = "images.ctfassets.net";

// The path of a Contentful image: /<space>/<asset>/<version>/<file name>.
// An address that is cut short does not match.
const IMAGE_PATH = /^(?:\/[^/]+){4}$/;

// The widths that the browser picks from. The text column is at most 688px wide.
// The largest width is about twice that, so a high-density screen gets a sharp image.
const WIDTHS = [400, 800, 1400];

// The src and srcset of a Contentful image. Any other address gives null.
// The Contentful editor inserts an address that starts with "//".
export function contentfulImage(address: string): { src: string; srcSet: string } | null {
  const url = address.startsWith("//") ? `https:${address}` : address;
  if (!URL.canParse(url)) return null;
  const { protocol, host, pathname } = new URL(url);
  if (protocol !== "https:" || host !== IMAGE_HOST || !IMAGE_PATH.test(pathname)) return null;
  const atWidth = (width: number) => `https://${IMAGE_HOST}${pathname}?fm=webp&q=90&w=${width}`;
  return {
    src: atWidth(WIDTHS[WIDTHS.length - 1]),
    srcSet: WIDTHS.map((width) => `${atWidth(width)} ${width}w`).join(", "),
  };
}
