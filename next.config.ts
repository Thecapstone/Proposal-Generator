import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingRoot: __dirname,
  // pdfkit and the PDF fonts are read from disk at run time.
  serverExternalPackages: ["pdfkit"],
  outputFileTracingIncludes: { "/api/review/*": ["./node_modules/dejavu-fonts-ttf/ttf/DejaVuSans*.ttf"] },
};

export default nextConfig;
