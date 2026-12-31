// 없어진 워크트리의 통합 테스트 DB를 지운다(pnpm db:test:prune, D87).
import { execFileSync } from "node:child_process";
import { existsSync, realpathSync } from "node:fs";

import { Client } from "pg";

import { LOCAL_ADMIN_DATABASE_URL, staleTestDatabases } from "./test-db";

function worktreeRoots(): string[] {
  const output = execFileSync("git", ["worktree", "list", "--porcelain"], {
    encoding: "utf8",
  });
  return output
    .split(/\r?\n/)
    .filter((line) => line.startsWith("worktree "))
    .map((line) => line.slice("worktree ".length))
    .filter((root) => existsSync(root))
    .map((root) => realpathSync.native(root));
}

async function main() {
  const roots = worktreeRoots();
  const client = new Client({ connectionString: LOCAL_ADMIN_DATABASE_URL });
  await client.connect();
  try {
    const { rows } = await client.query<{ datname: string }>(
      "SELECT datname FROM pg_database",
    );
    const stale = staleTestDatabases(
      rows.map((row) => row.datname),
      roots,
    );
    if (stale.length === 0) console.log("지울 테스트 DB가 없습니다.");
    for (const name of stale) {
      try {
        // 이름은 moa_test_<16진수 8자>만 통과한다. 접속 중인 DB는 Postgres가 거부한다.
        await client.query(`DROP DATABASE IF EXISTS "${name}"`);
        console.log(`삭제: ${name}`);
      } catch (error) {
        console.error(
          `건너뜀: ${name} (${error instanceof Error ? error.message : "알 수 없는 오류"})`,
        );
        process.exitCode = 1;
      }
    }
  } finally {
    await client.end();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
