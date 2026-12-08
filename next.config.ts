import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Dev only. The sandbox and a browser on 127.0.0.1 must be allowed to
  // open the hot-reload socket, or the page stays as static HTML.
  allowedDevOrigins: ["127.0.0.1"],
  images: {
    // iPhone Safari does not paint images served as attachments.
    contentDispositionType: "inline",
    contentSecurityPolicy: "script-src 'none'; frame-src 'none';",
    remotePatterns: [
      // Existing published files. New uploads go to Cloudflare R2.
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "media.patrickroziel.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
        pathname: "/**",
      },
    ],
  },
  outputFileTracingIncludes: {
    "/cards/**/*": ["./public/share/*.jpg", "./src/lib/og/fonts/*.ttf"],
    "/api/notes/*/share-image": ["./public/share/*.jpg", "./src/lib/og/fonts/*.ttf"]
  },
  htmlLimitedBots: /.*/,
};

export default nextConfig;
