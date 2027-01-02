import { describe, expect, it } from "vitest";

import { vercelBuildSteps } from "./build-steps";

describe("vercelBuildSteps", () => {
  it("프로덕션은 마이그레이션 뒤 빌드한다", () => {
    expect(vercelBuildSteps("production")).toEqual([
      "prisma migrate deploy",
      "next build",
    ]);
  });

  it("프리뷰는 마이그레이션 뒤 테스트 계정을 시드하고 빌드한다", () => {
    expect(vercelBuildSteps("preview")).toEqual([
      "prisma migrate deploy",
      "prisma db seed",
      "next build",
    ]);
  });

  it("Vercel 밖에서는 DB를 건드리지 않고 빌드만 한다", () => {
    expect(vercelBuildSteps(undefined)).toEqual(["next build"]);
    expect(vercelBuildSteps("development")).toEqual(["next build"]);
  });
});
