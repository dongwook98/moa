// 워크트리별 통합 테스트 DB 이름과 정리 대상(D87). DB 접속은 하지 않는다.
import { createHash } from "node:crypto";
import path from "node:path";

const LOCAL_SERVER_URL = "postgresql://moa:moa@localhost:5433";

/** 테스트 DB를 만들고 지울 때 접속하는 로컬 DB. */
export const LOCAL_ADMIN_DATABASE_URL = `${LOCAL_SERVER_URL}/moa`;

const WORKTREE_DATABASE_PATTERN = /^moa_test_[0-9a-f]{8}$/;

export function worktreeDatabaseName(
  root: string,
  platform: NodeJS.Platform = process.platform,
): string {
  // Windows 경로는 대소문자를 구분하지 않고, git은 `/`로 출력한다.
  const normalized =
    platform === "win32"
      ? path.win32.resolve(root).toLowerCase()
      : path.posix.resolve(root);
  const hash = createHash("sha256").update(normalized).digest("hex");
  return `moa_test_${hash.slice(0, 8)}`;
}

export function integrationDatabaseUrl(
  root: string,
  override: string | undefined,
): string {
  return override ?? `${LOCAL_SERVER_URL}/${worktreeDatabaseName(root)}`;
}

/** 남아 있는 워크트리 어디에서도 쓰지 않는 워크트리 테스트 DB를 고른다. */
export function staleTestDatabases(
  databases: string[],
  worktreeRoots: string[],
): string[] {
  const active = new Set(
    worktreeRoots.map((root) => worktreeDatabaseName(root)),
  );
  return databases.filter(
    (name) => WORKTREE_DATABASE_PATTERN.test(name) && !active.has(name),
  );
}
