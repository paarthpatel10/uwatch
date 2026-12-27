import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  // PGlite loads WebAssembly from its own package folder, so it can't be bundled.
  serverExternalPackages: ["@electric-sql/pglite", "postgres", "sharp"],
  // Room for a large exported list on the import page.
  experimental: { serverActions: { bodySizeLimit: "10mb" } },
  images: {
    // Artwork never changes at a given address, and some originals are over a megabyte.
    minimumCacheTTL: 60 * 60 * 24 * 30,
    remotePatterns: [
      { protocol: "https", hostname: "image.tmdb.org", pathname: "/t/p/**" },
      { protocol: "https", hostname: "s4.anilist.co", pathname: "/file/**" },
      { protocol: "https", hostname: "static.tvmaze.com", pathname: "/uploads/**" },
    ],
  },
};

export default nextConfig;
