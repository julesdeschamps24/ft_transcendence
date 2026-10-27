import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import { defineConfig, globalIgnores } from "eslint/config";

export default defineConfig([
  globalIgnores(["**/dist/"]),
  js.configs.recommended,
  {
    files: ["apps/web/**/*.{js,jsx}"],
    extends: [reactHooks.configs.flat.recommended, reactRefresh.configs.vite],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
  },
  {
    files: ["apps/api/**/*.js", "packages/**/*.js", "*.js"],
    languageOptions: { globals: globals.node },
  },
  {
    rules: { "no-console": "warn" },
  },
]);
