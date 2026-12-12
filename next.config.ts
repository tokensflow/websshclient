import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cloudflare serves the site as static files (npm run build:cf). The Node
  // self-hosted server (server.mjs) needs the normal build instead.
  // cacheComponents is off because static export does not support it.
  output: process.env.NEXT_OUTPUT === "export" ? "export" : undefined,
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
