import babel from "@rolldown/plugin-babel";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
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

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    babel({ presets: [reactCompilerPreset()] }),
    fireballsData(),
    viteSingleFile(),
    renameHtml(),
  ],
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    passWithNoTests: true,
  },
});
