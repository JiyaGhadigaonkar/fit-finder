/**
 * vite.config.ts: build and dev-server configuration.
 *
 * Layer:    tooling
 * Role:     Vite compiles the TypeScript/JSX and serves the app during development; the React plugin
 *           teaches it JSX. There is no backend. Start the app with `npm run dev`.
 * Uses:     vite, @vitejs/plugin-react
 * Used by:  npm scripts in package.json
 */

import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({ plugins: [react()] });
