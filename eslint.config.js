import js from "@eslint/js";
import globals from "globals";

export default [
  { ignores: ["**/dist/"] },
  js.configs.recommended,
  {
    files: ["apps/web/**/*.{js,jsx}"],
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
];
