import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  timeout: 45000,
  use: { baseURL: "http://localhost:3311", timezoneId: "America/Los_Angeles" },
  webServer: { command: "npx vite preview --port 3311 --strictPort", port: 3311, reuseExistingServer: true },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 900 } } },
    { name: "iphone", use: { ...devices["iPhone 15"] } },
  ],
});
