import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import svgr from "vite-plugin-svgr";
import ydkLoader from "vite-ydk-loader";
import tsconfigPaths from "vite-tsconfig-paths";
import sassDts from "vite-plugin-sass-dts";
import path from "path";
import arraybuffer from "vite-plugin-arraybuffer";

const isGoatBuild = process.env.VITE_RULE_ENVIRONMENT === "goat";
const goatCanvasColor = "#fff8e8";

// https://vitejs.dev/config/
export default defineConfig({
  worker: { format: "es" },
  css: {
    preprocessorOptions: {
      scss: {
        additionalData: `$neos-goat-build: ${isGoatBuild};`,
      },
    },
  },
  optimizeDeps: { entries: ["index.html"] },
  base: process.env.VITE_BASE_PATH || "/",
  plugins: [
    isGoatBuild && {
      name: "goat-page-canvas",
      transformIndexHtml: {
        order: "pre",
        handler: () => [
          {
            tag: "meta",
            attrs: { name: "theme-color", content: goatCanvasColor },
            injectTo: "head",
          },
          {
            tag: "meta",
            attrs: { name: "color-scheme", content: "light" },
            injectTo: "head",
          },
          {
            tag: "style",
            children: `html{--goat-canvas-color:${goatCanvasColor};background-color:var(--goat-canvas-color);color-scheme:light}`,
            injectTo: "head",
          },
        ],
      },
    },
    react(),
    svgr(),
    ydkLoader(),
    arraybuffer(),
    // Test runtimes contain copies of the server and Lua assets. Avoid scanning
    // those trees for unrelated tsconfigs during every browser test/build.
    tsconfigPaths({ projects: [path.resolve(__dirname, "tsconfig.json")] }),
    sassDts({
      enabledMode: ["development"],
      sourceDir: path.resolve(__dirname, "./src"),
    }),
  ],
  resolve: {
    extensions: [".mjs", ".js", ".mts", ".ts", ".jsx", ".tsx", ".json", ".ydk"],
  },
});
