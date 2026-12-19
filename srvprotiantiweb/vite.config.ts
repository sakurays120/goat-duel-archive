import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import svgr from "vite-plugin-svgr";
import ydkLoader from "vite-ydk-loader";
import tsconfigPaths from "vite-tsconfig-paths";
import sassDts from "vite-plugin-sass-dts";
import path from "path";
import arraybuffer from "vite-plugin-arraybuffer";

import {
  GOAT_LANDING_FAVICON,
  goatLandingMarkup,
  goatLandingScript,
  goatLandingStyle,
} from "./scripts/goat_landing.mjs";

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
        handler: (html: string) => ({
          html: html
            .replace(
              "<title>706 YGOPRO 1103</title>",
              "<title>GOAT 网页决斗</title>",
            )
            .replace(
              /<link rel="icon"[^>]*>/,
              () => `<link rel="icon" href="${GOAT_LANDING_FAVICON}" />`,
            )
            .replace(
              '<div id="root"></div>',
              () => `<div id="root"></div>\n${goatLandingMarkup()}`,
            ),
          tags: [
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
              children: `html{--goat-canvas-color:${goatCanvasColor};background-color:var(--goat-canvas-color);color-scheme:light}${goatLandingStyle()}`,
              injectTo: "head",
            },
            {
              tag: "script",
              children: goatLandingScript(),
              injectTo: "body",
            },
          ],
        }),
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
