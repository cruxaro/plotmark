import { defineConfig, devices } from '@playwright/test'

const port = Number(process.env.PLOTMARK_TEST_PORT ?? 4173)
const externalURL = process.env.PLOTMARK_TEST_URL
const baseURL = externalURL ?? `http://localhost:${port}`

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: { baseURL, trace: 'retain-on-failure', timezoneId: 'America/Chicago' },
  projects: [
    {
      name: 'chromium-desktop',
      use: { browserName: 'chromium', viewport: { width: 1440, height: 1000 } },
    },
    {
      name: 'webkit-desktop',
      use: { browserName: 'webkit', viewport: { width: 1440, height: 1000 } },
    },
    {
      name: 'firefox-desktop',
      use: { browserName: 'firefox', viewport: { width: 1440, height: 1000 } },
    },
    {
      name: 'chromium-phone',
      use: {
        ...devices['Pixel 7'],
        browserName: 'chromium',
        viewport: { width: 375, height: 812 },
      },
    },
    {
      name: 'webkit-phone',
      use: {
        ...devices['iPhone 13 mini'],
        browserName: 'webkit',
        viewport: { width: 375, height: 812 },
      },
    },
  ],
  webServer: externalURL
    ? undefined
    : {
        command: `npm run build && npm run preview -- --host localhost --strictPort --port ${port}`,
        url: baseURL,
        reuseExistingServer: false,
      },
})
