import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Built into ../play so GitHub Pages serves it at /my-portfolio/play/
export default defineConfig({
  base: "./",
  plugins: [react()],
  build: { outDir: "../play", emptyOutDir: true, chunkSizeWarningLimit: 1200 },
});
