import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  trailingSlash: true,
  // Blog metadata is local and cheap; put it in the initial document head for every crawler.
  htmlLimitedBots: /.*/,
};

export default nextConfig;
