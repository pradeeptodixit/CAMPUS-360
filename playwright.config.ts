import { defineConfig } from '@playwright/test';

const API_PORT = 5055;
const CLIENT_PORT = 4173;

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: `http://127.0.0.1:${CLIENT_PORT}`,
    headless: true,
    channel: process.env.PW_CHANNEL || undefined,
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'npm run start --prefix server',
      url: `http://127.0.0.1:${API_PORT}/api/v1/health`,
      timeout: 120_000,
      reuseExistingServer: false,
      stdout: 'pipe',
      stderr: 'pipe',
      env: {
        NODE_ENV: 'development',
        PORT: String(API_PORT),
        USE_IN_MEMORY_DB: 'true',
        AUTO_SEED_DEMO: 'true',
        ENABLE_DEMO_LOGIN_HELPER: 'true',
        BOOTSTRAP_ADMIN_EMAIL: 'admin@campus360.edu',
        BOOTSTRAP_ADMIN_PASSWORD: 'Campus360@TestSuperAdmin2026!',
        DEMO_ACCOUNT_PASSWORD: 'Campus360@Demo2026',
        CORS_ORIGINS: `http://127.0.0.1:${CLIENT_PORT},http://localhost:${CLIENT_PORT}`,
      },
    },
    {
      command: `npm run dev --prefix client -- --port ${CLIENT_PORT} --host 127.0.0.1 --strictPort`,
      url: `http://127.0.0.1:${CLIENT_PORT}`,
      timeout: 60_000,
      reuseExistingServer: false,
      stdout: 'pipe',
      stderr: 'pipe',
      env: {
        VITE_API_URL: `http://127.0.0.1:${API_PORT}/api/v1`,
        VITE_SOCKET_URL: `http://127.0.0.1:${API_PORT}`,
        VITE_API_PROXY_TARGET: `http://127.0.0.1:${API_PORT}`,
      },
    },
  ],
});
