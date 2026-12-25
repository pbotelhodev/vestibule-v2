import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { publicSeoBuild } from "./scripts/public-seo.js";

export default defineConfig({
  plugins: [react(), tailwindcss(), publicSeoBuild()],
  server: {
    proxy: {
      "/api": "http://localhost:3000",
    },
    host: true
  },
});

