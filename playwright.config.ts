import { defineConfig, devices } from "@playwright/test"

// Smoke test against the production build (`npm run build` first): `npm run e2e`.
// E2E_BASE_URL=https://…/swd-v3-demo/ runs the same test against the published site (no local server).
// The password of the gate comes from E2E_PASSWORD (a GitHub Actions secret in CI), never from the repo.
const PORT = 4173
const REMOTE = process.env.E2E_BASE_URL
export default defineConfig({
  testDir: "e2e",
  testMatch: "*.e2e.ts", // not *.spec.ts: vitest would pick those up
  timeout: 60_000,
  expect: { timeout: 15_000 },
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  use: { baseURL: REMOTE ?? `http://localhost:${PORT}/`, trace: "retain-on-failure", ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
  webServer: REMOTE ? undefined : { command: `npx vite preview --port ${PORT} --strictPort`, url: `http://localhost:${PORT}/`, reuseExistingServer: !process.env.CI, timeout: 60_000 },
})
