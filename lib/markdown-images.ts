import Markdown from "react-markdown";
import { contentfulImage } from "./contentful/images";
import { GFM_PLUGINS } from "./markdown-plugins";

type MarkdownNode = { url?: string; children?: MarkdownNode[] };

// Keeps each address as the Founder wrote it, and adds its index to the address: "/a.png#0".
// The renderer percent-encodes an address, and the index then finds the written one.
function indexAddresses(node: MarkdownNode, written: string[]) {
  if (node.url !== undefined) node.url += `#${written.push(node.url) - 1}`;
  for (const child of node.children ?? []) indexAddresses(child, written);
}

// The image addresses in a Blog Post body that the site cannot show, as the Founder wrote them.
// The page's own Markdown renderer finds the images, so the check and the page never disagree.
export function refusedImages(body: string): string[] {
  const written: string[] = [];
  const refused: string[] = [];
  Markdown({
    children: body,
    remarkPlugins: [...GFM_PLUGINS, () => (tree: MarkdownNode) => indexAddresses(tree, written)],
    urlTransform: (url, key, node) => {
      if (node.tagName !== "img" || key !== "src") return url;
      const end = url.lastIndexOf("#");
      // The check reads the encoded address, as the page does.
      if (!contentfulImage(url.slice(0, end))) refused.push(written[Number(url.slice(end + 1))]);
      return url;
    },
  });
  return refused;
}
