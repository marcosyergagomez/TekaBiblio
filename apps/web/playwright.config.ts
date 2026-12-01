import path from 'node:path';
import { defineConfig, devices } from '@playwright/test';

const apiDir = path.resolve(__dirname, '../api');

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: {
    timeout: 15_000,
  },
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'on-first-retry',
  },
  webServer: [
    {
      command: 'corepack pnpm exec nest start',
      cwd: apiDir,
      port: 3100,
      reuseExistingServer: false,
      timeout: 180_000,
      env: {
        ...process.env,
        NODE_ENV: 'development',
        PORT: '3100',
        DB_HOST: process.env.DB_HOST ?? '127.0.0.1',
        DB_PORT: process.env.DB_PORT ?? '3306',
        DB_USER: process.env.DB_USER ?? 'root',
        DB_PASSWORD: process.env.DB_PASSWORD ?? 'root',
        DB_NAME: process.env.DB_NAME ?? 'tekabiblio_test',
        JWT_SECRET:
          process.env.JWT_SECRET ?? 'tekabiblio-e2e-jwt-secret-32-characters',
      },
    },
    {
      command: 'corepack pnpm dev --host 127.0.0.1 --port 4173',
      cwd: __dirname,
      port: 4173,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: {
        ...process.env,
        VITE_API_URL: 'http://127.0.0.1:3100',
      },
    },
  ],
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
