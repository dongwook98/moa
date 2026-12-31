import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";

import { Client } from "pg";
import type { TestProject } from "vitest/node";

import { LOCAL_ADMIN_DATABASE_URL } from "../../scripts/test-db";

/** 워크트리에서 처음 실행하면 DB가 없으므로 만든다. */
async function createDatabaseIfMissing(databaseUrl: string) {
  const name = new URL(databaseUrl).pathname.slice(1);
  const client = new Client({ connectionString: LOCAL_ADMIN_DATABASE_URL });
  await client.connect();
  try {
    const { rowCount } = await client.query(
      "SELECT 1 FROM pg_database WHERE datname = $1",
      [name],
    );
    if (!rowCount) {
      await client.query(`CREATE DATABASE ${client.escapeIdentifier(name)}`);
    }
  } finally {
    await client.end();
  }
}

/**
 * 테스트 DB를 준비하고 마이그레이션을 적용한다.
 * TEST_DATABASE_URL을 지정하면(CI) 그 DB가 이미 있다고 보고 만들지 않는다.
 * `pnpm exec`를 거치지 않고 node로 prisma CLI를 바로 실행한다. Windows에서는 `pnpm`이
 * `pnpm.cmd`라 `execFileSync("pnpm")`가 ENOENT로 실패하기 때문이다.
 */
export default async function setup(project: TestProject) {
  const databaseUrl = project.config.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("test.env.DATABASE_URL is not set");

  if (process.env.TEST_DATABASE_URL === undefined) {
    await createDatabaseIfMissing(databaseUrl);
  }

  const prismaCli = createRequire(import.meta.url).resolve(
    "prisma/build/index.js",
  );
  execFileSync(process.execPath, [prismaCli, "migrate", "deploy"], {
    env: {
      ...process.env,
      DATABASE_URL: databaseUrl,
      // prisma.config.ts는 이 값을 먼저 쓴다. .env에 있어도 테스트 DB로 가게 한다.
      DATABASE_URL_UNPOOLED: databaseUrl,
    },
    stdio: "inherit",
  });
}
