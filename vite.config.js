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
        assetFileNames: ({ names }) => names.includes("eng.traineddata.gz")
          ? "assets/ocr/eng.traineddata.gz"
          : "assets/[name]-[hash][extname]",
      },
    },
  },
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
});
