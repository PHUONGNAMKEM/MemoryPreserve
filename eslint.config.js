// @ts-check
import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import globals from "globals";
import tseslint from "typescript-eslint";

export default defineConfig([
    globalIgnores(["**/dist/", "**/coverage/", "**/playwright-report/", "**/test-results/", "docs/test-reports/"]),
    {
        files: ["**/*.{js,mjs,cjs,ts,tsx}"],
        extends: [js.configs.recommended, tseslint.configs.recommended],
        languageOptions: {
            ecmaVersion: 2023,
            globals: { ...globals.node },
        },
        rules: {
            "@typescript-eslint/consistent-type-imports": ["error", { fixStyle: "inline-type-imports" }],
            "@typescript-eslint/no-unused-vars": [
                "error",
                { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" },
            ],
            eqeqeq: ["error", "smart"],
            "no-console": ["warn", { allow: ["warn", "error"] }],
        },
    },
    {
        files: ["apps/web/src/**/*.{ts,tsx}"],
        extends: [reactHooks.configs.flat.recommended, reactRefresh.configs.vite],
        languageOptions: {
            globals: { ...globals.browser },
        },
    },
    {
        // Script cổ điển chạy trước React (không phải module)
        files: ["apps/web/public/**/*.js"],
        languageOptions: {
            sourceType: "script",
            globals: { ...globals.browser },
        },
    },
]);
