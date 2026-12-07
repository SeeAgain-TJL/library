import { randomBytes } from "node:crypto";
import { defineConfig } from "@playwright/test";
process.env.E2E_OPERATOR_SECRET ??= randomBytes(20).toString("hex");
export default defineConfig({
  testDir: "./tests/browser",
  workers: 1,
  timeout: 75000,
  use: {
    baseURL: "http://127.0.0.1:10011",
    channel: process.env.PW_CHANNEL || undefined,
  },
  webServer: {
    command: "node scripts/test-server.mjs",
    url: "http://127.0.0.1:10011",
    reuseExistingServer: false,
    timeout: 60000,
  },
});
