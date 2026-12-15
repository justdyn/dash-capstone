import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Vendored reference and local scratch. Gitignored; not app source.
    ".docs/**",
    "tmp/**",
    "**/.pytest_cache/",
    "backend/",
    "graphify-out/",
    "playwright-bug-discovery.cjs",
    "playwright-bug-discovery.mjs",
    // Agent skill tooling (third-party scripts), not app source.
    ".agents/**",
    ".claude/**",
    ".cursor/**",
  ]),
]);

export default eslintConfig;
