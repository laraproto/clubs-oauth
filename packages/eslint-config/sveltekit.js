import svelte from "eslint-plugin-svelte";
import ts from "typescript-eslint";
import { defineConfig } from "eslint/config";

import { config } from "./base.js";

export const svelteKitConfig = defineConfig(
  config,
  svelte.configs.recommended,
  svelte.configs.prettier,
  {
    files: ["**/*.svelte", "**/*.svelte.ts", "**/*.svelte.js"],
    languageOptions: {
      parserOptions: {
        projectService: true,
        extraFileExtensions: [".svelte"],
        parser: ts.parser,
      },
    },
  },
);
