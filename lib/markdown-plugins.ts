import remarkGfm from "remark-gfm";

// The remark plugins of a Blog Post body. The page and the publish check share this list,
// so both find the same images.
export const GFM_PLUGINS = [remarkGfm];
