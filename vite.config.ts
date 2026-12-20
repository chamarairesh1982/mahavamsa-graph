import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
export default defineConfig({
  base: "./",
  plugins: [tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (
            id.includes("cytoscape-dagre") ||
            id.includes("/dagre/") ||
            id.includes("/graphlib/")
          )
            return "hierarchy";
          if (id.includes("/cytoscape/")) return "canvas-engine";
          if (/node_modules\/(react(-dom)?|scheduler)\//.test(id))
            return "react";
          if (id.endsWith("mahavamsa-kg.json")) return "chronicle-data";
        },
      },
    },
  },
});
