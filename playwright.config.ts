import { defineConfig, devices } from '@playwright/test';

// The same kind of address as GitHub Pages, so that wrong paths are found here.
const url = 'http://localhost:4173/blastwiseweb/';

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 4,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: url,
    trace: 'retain-on-failure',
    // Lets a computer with Chrome skip `npx playwright install`.
    ...(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {}),
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --strictPort',
    env: { BASE_PATH: 'blastwiseweb' },
    url,
    reuseExistingServer: false,
  },
});
