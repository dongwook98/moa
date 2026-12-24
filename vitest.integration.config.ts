import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// 통합 테스트: Docker Postgres의 moa_test DB를 쓴다. Prisma를 mock하지 않는다.
const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  "postgresql://moa:moa@localhost:5433/moa_test";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["tests/integration/**/*.test.ts"],
    globalSetup: ["tests/integration/global-setup.ts"],
    setupFiles: ["tests/integration/setup.ts"],
    // 같은 DB를 쓰므로 파일을 순서대로 실행한다.
    fileParallelism: false,
    env: {
      DATABASE_URL: TEST_DATABASE_URL,
      BETTER_AUTH_SECRET: "test-secret-0123456789abcdefghijklmnopqrstuvwxyz",
      BETTER_AUTH_URL: "http://localhost:3000",
      SMTP_USER: "",
      SMTP_PASSWORD: "",
      GOOGLE_CLIENT_ID: "",
      GITHUB_CLIENT_ID: "",
    },
  },
});
