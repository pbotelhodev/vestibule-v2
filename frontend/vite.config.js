import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { publicSeoBuild } from "./scripts/public-seo.js";
import {localOcrAssets} from "./scripts/local-ocr-assets.js";

export default defineConfig({
  plugins: [react(), tailwindcss(), publicSeoBuild(), localOcrAssets()],
  server: {
    proxy: {
      "/api": "http://localhost:3000",
    },
    host: true
  },
});

