import { execFileSync } from "node:child_process";

import type { TestProject } from "vitest/node";

/** 테스트 DB에 마이그레이션을 적용한다. */
export default function setup(project: TestProject) {
  const databaseUrl = project.config.env.DATABASE_URL;
  execFileSync("pnpm", ["exec", "prisma", "migrate", "deploy"], {
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: "inherit",
  });
}
