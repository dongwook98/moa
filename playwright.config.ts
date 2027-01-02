import { defineConfig, devices } from "@playwright/test";

// E2E: Docker Postgres의 moa_test DB를 쓴다. 모든 워크트리가 DB와 포트를 함께 쓰므로 E2E끼리는 동시에 돌리지 않는다(D87).
const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  "postgresql://moa:moa@localhost:5433/moa_test";
const PORT = 3100;
const BASE_URL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "tests/e2e/global-setup.ts",
  // 테스트마다 새 계정을 만들어 데이터가 겹치지 않는다.
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 1 : undefined,
  // dev 서버는 처음 여는 화면·API를 그때 컴파일한다. 여러 worker가 동시에 컴파일하면 요청 하나가 15초를 넘기도 한다.
  timeout: 90_000,
  expect: { timeout: 30_000 },
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: BASE_URL,
    locale: "ko-KR",
    timezoneId: "Asia/Seoul",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // production(next start)은 SMTP 키 없이 메일을 보내면 오류를 낸다. dev는 메일을 콘솔에 남긴다.
    command: `pnpm exec next dev --port ${PORT}`,
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    env: {
      DATABASE_URL: TEST_DATABASE_URL,
      BETTER_AUTH_SECRET: "e2e-secret-0123456789abcdefghijklmnopqrstuvwxyz",
      BETTER_AUTH_URL: BASE_URL,
      NEXT_PUBLIC_OAUTH_ENABLED: "false",
      SMTP_USER: "",
      SMTP_PASSWORD: "",
    },
  },
});
