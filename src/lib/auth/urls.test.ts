import { describe, expect, it } from "vitest";

import { authUrls } from "./urls";

describe("authUrls", () => {
  it("BETTER_AUTH_URL이 있으면 그 주소를 쓴다", () => {
    expect(authUrls({ BETTER_AUTH_URL: "http://localhost:3000" })).toEqual({
      baseURL: "http://localhost:3000",
      trustedOrigins: [],
    });
  });

  it("프로덕션은 프로젝트 프로덕션 주소를 쓰고 배포별 주소도 믿는다", () => {
    expect(
      authUrls({
        VERCEL_ENV: "production",
        VERCEL_PROJECT_PRODUCTION_URL: "moa.vercel.app",
        VERCEL_URL: "moa-abc123.vercel.app",
      }),
    ).toEqual({
      baseURL: "https://moa.vercel.app",
      trustedOrigins: ["https://moa-abc123.vercel.app"],
    });
  });

  it("프리뷰는 브랜치 주소를 쓰고 배포별 주소도 믿는다", () => {
    expect(
      authUrls({
        VERCEL_ENV: "preview",
        VERCEL_BRANCH_URL: "moa-git-feat-x.vercel.app",
        VERCEL_URL: "moa-abc123.vercel.app",
      }),
    ).toEqual({
      baseURL: "https://moa-git-feat-x.vercel.app",
      trustedOrigins: ["https://moa-abc123.vercel.app"],
    });
  });

  it("프리뷰에 브랜치 주소가 없으면 배포별 주소를 쓴다", () => {
    expect(
      authUrls({ VERCEL_ENV: "preview", VERCEL_URL: "moa-abc123.vercel.app" }),
    ).toEqual({ baseURL: "https://moa-abc123.vercel.app", trustedOrigins: [] });
  });

  it("BETTER_AUTH_URL이 있어도 Vercel 배포별 주소는 믿는다", () => {
    expect(
      authUrls({
        BETTER_AUTH_URL: "https://moa.example.com",
        VERCEL_ENV: "production",
        VERCEL_URL: "moa-abc123.vercel.app",
      }),
    ).toEqual({
      baseURL: "https://moa.example.com",
      trustedOrigins: ["https://moa-abc123.vercel.app"],
    });
  });

  it("아무 값도 없으면 baseURL을 정하지 않는다", () => {
    expect(authUrls({})).toEqual({ baseURL: undefined, trustedOrigins: [] });
  });
});
