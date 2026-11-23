import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  images: {
    // Gallery and flyer images may be hosted anywhere the team uploads them.
    remotePatterns: [{ protocol: "https", hostname: "**" }],
  },
};

export default config;
