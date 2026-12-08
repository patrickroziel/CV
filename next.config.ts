import type { NextConfig } from "next";

import {createHash} from "node:crypto";
import {readFileSync,readdirSync} from "node:fs";

const cardArt = createHash("sha256");
for (const file of [
  "src/lib/og/edition-card.tsx", "src/lib/editions/sections.ts",
  "src/app/fonts/Anton-Regular.ttf", "src/lib/og/fonts/Manrope.ttf",
  ...readdirSync("public/share").filter(name=>name.endsWith(".jpg")).sort().map(name=>"public/share/"+name),
]) {
  cardArt.update(file).update(readFileSync(file));
}

const nextConfig: NextConfig = {
  env: {CARD_ART_REVISION:cardArt.digest("hex").slice(0,20)},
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
    "/cards/**/*": ["./public/share/*.jpg", "./src/lib/og/fonts/*.ttf", "./src/app/fonts/Anton-Regular.ttf"],
    "/api/notes/*/share-image": ["./public/share/*.jpg", "./src/lib/og/fonts/*.ttf", "./src/app/fonts/Anton-Regular.ttf"]
  },
  htmlLimitedBots: /.*/,
};

export default nextConfig;
