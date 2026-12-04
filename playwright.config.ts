import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.CINEVAULT_TEST_URL || "http://127.0.0.1:3000";
export default defineConfig({
  testDir: "tests/e2e",
  use: {
    ...devices["Desktop Chrome"],
    baseURL,
    channel: process.env.CINEVAULT_CHROME_CHANNEL || undefined,
    actionTimeout: 20_000,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  workers: 1,
  timeout: 75_000,
  expect: { timeout: 12_000 },
  reporter: "list",
  webServer: process.env.CINEVAULT_TEST_URL ? undefined : {
    command: "npm run dev -- --hostname 127.0.0.1 --port 3000",
    url: baseURL, reuseExistingServer: true, timeout: 110_000,
  },
});
