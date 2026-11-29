import babel from "@rolldown/plugin-babel";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { readFileSync } from "node:fs";
import type { Plugin } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import { defineConfig } from "vitest/config";

import { fireballsData } from "./tools/fireballs-data.ts";

const OUT = "bolide-events.html";

const renameHtml = (): Plugin => ({
  name: "rename-html",
  enforce: "post",
  generateBundle(_options, bundle) {
    const page = bundle["index.html"];
    if (page) page.fileName = OUT;
  },
});

/* Vite emits the icon as a separate file, which the single-file build can't have */
const inlineFavicon = (): Plugin => ({
  name: "inline-favicon",
  apply: "build",
  transformIndexHtml: {
    order: "pre",
    handler: (html) =>
      html.replace(
        'href="/src/favicon.svg"',
        `href="data:image/svg+xml,${encodeURIComponent(readFileSync("src/favicon.svg", "utf8").trim())}"`,
      ),
  },
});

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    babel({ presets: [reactCompilerPreset()] }),
    fireballsData(),
    inlineFavicon(),
    viteSingleFile(),
    renameHtml(),
  ],
  /* the only page; the dependency scan would otherwise also crawl the old pages in original/ */
  optimizeDeps: { entries: ["index.html"] },
  build: {
    /* style.css is already minified by hand, and Lightning CSS moves font-variant-numeric before the font
       shorthand that resets it */
    cssMinify: false,
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    passWithNoTests: true,
  },
});
