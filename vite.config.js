import { fileURLToPath, URL } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Base44 vite plugin je uklonjen (D1): davao je samo alias "@/" i Base44 alate (analitika, vizuelni editor).
export default defineConfig({
  logLevel: "error",
  plugins: [react()],
  test: { include: ["src/**/*.test.{js,jsx,ts,tsx}"] },
  build: {
    rollupOptions: {
      output: {
        // Shipvela's SPA rewrites serve only known static extensions.
        assetFileNames: ({ names }) => {
          if (names.includes("eng.traineddata.gz")) return "assets/ocr/[name]-[hash].txt";
          if (names.includes("pdf.worker.min.mjs")) return "assets/[name]-[hash].js";
          return "assets/[name]-[hash][extname]";
        },
      },
    },
  },
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
});
