import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingRoot: __dirname,
  // pdfkit and the PDF fonts are read from disk at run time.
  serverExternalPackages: ["pdfkit"],
  // The build cannot detect these, so list them or they are missing on Vercel.
  // pdfkit loads its built-in Helvetica for every new document.
  outputFileTracingIncludes: {
    "/api/review/*": [
      "./node_modules/dejavu-fonts-ttf/ttf/DejaVuSans*.ttf",
      "./node_modules/pdfkit/js/standard-fonts/**/*.cjs",
    ],
  },
};

export default nextConfig;
