import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cloudflare serves the site as static files (npm run build:cf). The
  // self-hosted Docker image runs server.mjs on top of the standalone build,
  // which carries only the runtime files Next.js needs.
  // cacheComponents is off because static export does not support it.
  output: process.env.NEXT_OUTPUT === "export" ? "export" : "standalone",
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
