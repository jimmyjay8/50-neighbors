import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Every page is personal to the signed-in neighbor, so pages render per request.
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
