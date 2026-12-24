import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    fileParallelism: false,
    env: {
      DATABASE_URL: "file:./dev.db",
      JWT_SECRET: "navaja-barber-pro-dev-secret-2026-clave-robusta-32-chars",
    },
  },
});