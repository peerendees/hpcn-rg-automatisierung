import type { NextConfig } from "next";

/** Nur das Dockerfile setzt BUILD_STANDALONE=1; auf Vercel bleibt der Build unverändert. */
const standalone = process.env.BUILD_STANDALONE === "1";

const nextConfig: NextConfig = {
  output: standalone ? "standalone" : undefined,
  serverExternalPackages: [
    "@sparticuz/chromium",
    "puppeteer-core",
    "mammoth",
    "docxtemplater",
    "pizzip",
  ],
  /** Chromium-Binärpakete für PDF (Serverless / File Tracing) mit ausliefern; das Image bringt eigenes Chromium mit */
  outputFileTracingIncludes: standalone
    ? undefined
    : {
        "/api/generate": [
          "./node_modules/@sparticuz/chromium/**/*",
          "./node_modules/@sparticuz/chromium/bin/**/*",
        ],
      },
};

export default nextConfig;
