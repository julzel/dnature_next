import type { NextConfig } from "next";
import { indexingHeaders } from "./lib/seo/config";

const nextConfig: NextConfig = {
  serverExternalPackages: ["better-auth", "pg"],
  // Developer-only account files must stay out of deployment artifacts.
  outputFileTracingExcludes: { "/*": ["./.dnature/**/*"] },
  allowedDevOrigins: (process.env.ALLOWED_DEV_ORIGINS ?? "")
    .split(",")
    .map((hostname) => hostname.trim())
    .filter(Boolean),
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    remotePatterns: [{ protocol: "https", hostname: "images.ctfassets.net" }],
  },
  headers: () => indexingHeaders(),
  redirects: () => [{ source: "/mi-dnature/alimentacion", destination: "/mi-dnature/mis-mascotas", permanent: true }],
};

export default nextConfig;
