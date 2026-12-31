import { describe, expect, it } from "vitest";

import {
  integrationDatabaseUrl,
  staleTestDatabases,
  worktreeDatabaseName,
} from "./test-db";

describe("worktreeDatabaseName", () => {
  it("같은 경로는 항상 같은 이름, 다른 경로는 다른 이름이다", () => {
    const name = worktreeDatabaseName("/work/moa", "linux");
    expect(name).toMatch(/^moa_test_[0-9a-f]{8}$/);
    expect(worktreeDatabaseName("/work/moa/", "linux")).toBe(name);
    expect(worktreeDatabaseName("/work/moa-2", "linux")).not.toBe(name);
  });

  it("Windows에서는 대소문자와 구분자 차이를 같은 경로로 본다", () => {
    expect(worktreeDatabaseName("C:\\Work\\moa\\", "win32")).toBe(
      worktreeDatabaseName("c:/work/moa", "win32"),
    );
  });

  it("Linux에서는 대소문자가 다르면 다른 경로다", () => {
    expect(worktreeDatabaseName("/work/Moa", "linux")).not.toBe(
      worktreeDatabaseName("/work/moa", "linux"),
    );
  });
});

describe("integrationDatabaseUrl", () => {
  it("TEST_DATABASE_URL이 있으면 그대로 쓴다", () => {
    const url = "postgresql://moa:moa@localhost:5432/moa_test";
    expect(integrationDatabaseUrl("/work/moa", url)).toBe(url);
  });

  it("없으면 워크트리 DB를 쓴다", () => {
    expect(integrationDatabaseUrl("/work/moa", undefined)).toBe(
      `postgresql://moa:moa@localhost:5433/${worktreeDatabaseName("/work/moa")}`,
    );
  });
});

describe("staleTestDatabases", () => {
  it("남아 있는 워크트리의 DB와 공용 DB는 고르지 않는다", () => {
    const active = worktreeDatabaseName("/work/moa");
    const stale = worktreeDatabaseName("/work/removed");
    expect(
      staleTestDatabases(
        [
          "postgres",
          "moa",
          "moa_test",
          "moa_test_backup",
          `${stale}_copy`,
          active,
          stale,
        ],
        ["/work/moa"],
      ),
    ).toEqual([stale]);
  });
});
