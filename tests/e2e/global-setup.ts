import { execFileSync } from "node:child_process";

import type { FullConfig } from "@playwright/test";
import { Client } from "pg";

/** 테스트 DB에 마이그레이션을 적용하고, 이전 실행의 데이터와 rate limit 기록을 비운다. */
export default async function globalSetup(config: FullConfig) {
  const databaseUrl = config.webServer?.env?.DATABASE_URL;
  if (!databaseUrl) throw new Error("webServer.env.DATABASE_URL is not set");

  execFileSync("pnpm", ["exec", "prisma", "migrate", "deploy"], {
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: "inherit",
    // Windows의 pnpm은 pnpm.cmd라서 셸을 거쳐야 찾는다.
    shell: process.platform === "win32",
  });

  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await client.query(
      'TRUNCATE TABLE "users", "verifications", "rate_limits" RESTART IDENTITY CASCADE',
    );
  } finally {
    await client.end();
  }
}
