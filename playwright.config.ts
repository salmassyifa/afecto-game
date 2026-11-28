import { defineConfig, devices } from '@playwright/test';

// Phone (400x844) and laptop (1100x800) sizes come from the RFC's definition of done.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: 'http://localhost:5180' },
  webServer: {
    command: 'npm run prototype -- --strictPort',
    url: 'http://localhost:5180',
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    {
      name: 'phone-chrome',
      use: { ...devices['Desktop Chrome'], viewport: { width: 400, height: 844 }, hasTouch: true },
    },
    {
      name: 'laptop-chrome',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1100, height: 800 } },
    },
    {
      name: 'phone-webkit',
      use: { ...devices['Desktop Safari'], viewport: { width: 400, height: 844 }, hasTouch: true },
    },
  ],
});
