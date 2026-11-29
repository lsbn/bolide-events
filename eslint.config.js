import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import prettierRecommended from "eslint-plugin-prettier/recommended";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import simpleImportSort from "eslint-plugin-simple-import-sort";
import globals from "globals";
import tseslint from "typescript-eslint";

const importSort = {
  plugins: {
    "simple-import-sort": simpleImportSort,
  },
  rules: {
    // External packages first, blank line, then relative paths.
    // simple-import-sort internally prefixes side-effect-only imports (e.g. `import
    // './style.css'`) with a marker char, hence the optional `?` in both patterns.
    "simple-import-sort/imports": ["error", { groups: [["^\\u0000?[^.]"], ["^\\u0000?\\."]] }],
  },
};

const unusedVars = {
  "no-unused-vars": "off",
  "@typescript-eslint/no-unused-vars": [
    "warn",
    {
      argsIgnorePattern: "^_",
      varsIgnorePattern: "^_",
      caughtErrorsIgnorePattern: "^_",
      destructuredArrayIgnorePattern: "^_",
    },
  ],
};

export default defineConfig([
  globalIgnores(["dist", "src/app.js", "tests/reference", "test-results", "playwright-report"]),
  {
    files: ["**/*.{ts,tsx}"],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
      prettierRecommended,
    ],
    ...importSort,
    languageOptions: {
      globals: globals.browser,
    },
    rules: {
      ...importSort.rules,
      ...unusedVars,
    },
  },
  {
    files: ["tests/**/*.ts", "tools/**/*.{ts,js,mjs}", "*.config.{ts,js}"],
    languageOptions: {
      globals: globals.node,
    },
  },
  {
    files: ["tools/**/*.{js,mjs}", "*.config.js"],
    extends: [js.configs.recommended, prettierRecommended],
    ...importSort,
  },
]);
