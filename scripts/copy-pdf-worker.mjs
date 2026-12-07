// Serve the pdf.js worker from our own site (never a CDN), so the CSP can stay 'self'-only.
import { copyFileSync, existsSync, mkdirSync } from "node:fs";

const from = "node_modules/pdfjs-dist/build/pdf.worker.min.mjs";
if (existsSync(from)) {
  mkdirSync("public", { recursive: true });
  copyFileSync(from, "public/pdf.worker.min.mjs");
  console.log("✓ pdf.js worker copied to public/");
}
