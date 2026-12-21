import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";

import type { TestProject } from "vitest/node";

/**
 * 테스트 DB에 마이그레이션을 적용한다.
 * `pnpm exec`를 거치지 않고 node로 prisma CLI를 바로 실행한다. Windows에서는 `pnpm`이
 * `pnpm.cmd`라 `execFileSync("pnpm")`가 ENOENT로 실패하기 때문이다.
 */
export default function setup(project: TestProject) {
  const databaseUrl = project.config.env.DATABASE_URL;
  const prismaCli = createRequire(import.meta.url).resolve(
    "prisma/build/index.js",
  );
  execFileSync(process.execPath, [prismaCli, "migrate", "deploy"], {
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: "inherit",
  });
}
