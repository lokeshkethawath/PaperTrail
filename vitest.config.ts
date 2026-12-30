import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    // Integration tests use their own SQLite file, never your dev data.
    env: { DATABASE_URL: "file:./test.db", APP_TODAY: "2027-01-11" },
    globalSetup: ["./tests/global-setup.ts"],
    // The integration tests share one database file, so run files one at a time.
    fileParallelism: false,
  },
});
