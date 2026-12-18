import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://127.0.0.1:3211";
export default defineConfig({
  testDir: "./features/orders/tests/commerce",
  timeout: 120000,
  expect: { timeout: 25000 },
  workers: 1,
  reporter: "list",
  use: {
    actionTimeout: 25000,
    baseURL,
    locale: "es-CR",
    reducedMotion: "reduce",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "chromium", use: devices["Desktop Chrome"] },
    { name: "mobile", use: devices["Pixel 7"] },
  ],
  webServer: {
    command: "npm run build && npm run start -- --hostname 127.0.0.1 --port 3211",
    url: baseURL + "/carrito",
    reuseExistingServer: false,
    timeout: 240000,
    stdout: "pipe",
    env: {
      NODE_OPTIONS: "--import=./features/orders/tests/commerce/catalog.mjs",
      AVIFY_GRAPHQL_URL: "https://catalog.invalid/graphql",
      AVIFY_API_KEY: "fixture",
      CONTENTFUL_SPACE_ID: "test-commerce",
      CONTENTFUL_DELIVERY_API_KEY: "fixture",
      COMMERCE_MODE: "simulate",
      ACCOUNT_TEST_DB: "1",
      ACCOUNT_DATABASE_URL: "",
      AVIFY_WRITES: "off",
      BETTER_AUTH_URL: baseURL,
      CONTEXT: "dev",
      VERCEL_ENV: "development",
      NEXT_TELEMETRY_DISABLED: "1",
    },
  },
});
