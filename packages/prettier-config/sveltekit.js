import baseConfig from "./base.js";

/** @type {import("prettier").Config} */
const config = {
  ...baseConfig,
  plugins: ["prettier-plugin-svelte", "prettier-plugin-tailwindcss"],
  overrides: [{ files: "*.svelte", options: { parser: "svelte" } }],
  tailwindStylesheet: "./src/routes/layout.css",
};

export default config;
