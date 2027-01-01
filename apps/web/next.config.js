/** @type {import('next').NextConfig} */
const nextConfig = {
  skipTrailingSlashRedirect: true,
  async rewrites() {
    // Rewrites are fixed at build time, so the backend address must not appear here.
    // src/app/api/[...path]/route.ts reads it on each request instead.
    return [{ source: "/health/floci", destination: "/api/health/floci" }];
  },
};

module.exports = nextConfig;
