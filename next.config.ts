import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cache Components / PPR are not supported by OpenNext on Cloudflare yet.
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
