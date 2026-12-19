import { defineConfig } from "@playwright/test";
export default defineConfig({
  testMatch: "**/browser.spec.ts",
  workers: 1,
  timeout: 60000,
  webServer: {
    command: "npm run preview -- --port 4173",
    url: "http://127.0.0.1:4173/health",
    reuseExistingServer: true,
  },
  use: {
    baseURL: "http://127.0.0.1:4173",
    launchOptions: {
      executablePath: process.env.CHROME_PATH,
      args: ["--disable-gpu"],
    },
  },
});
