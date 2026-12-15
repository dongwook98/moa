import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { config, proxy } from "./proxy";

function request(path: string, cookie?: string) {
  return new NextRequest(`http://localhost:3000${path}`, {
    headers: cookie ? { cookie } : {},
  });
}

describe("proxy", () => {
  it("세션 쿠키가 없으면 원래 경로를 next에 담아 로그인으로 보낸다", () => {
    const response = proxy(request("/journal?page=2"));

    expect(response.status).toBe(307);
    const location = new URL(response.headers.get("location") ?? "");
    expect(location.pathname).toBe("/login");
    expect(location.searchParams.get("next")).toBe("/journal?page=2");
  });

  it("세션 쿠키가 있으면 통과시킨다(검증은 서버 세션 확인이 한다)", () => {
    const response = proxy(
      request("/dashboard", "better-auth.session_token=abc.def"),
    );

    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("보호 영역 6곳만 검사한다", () => {
    expect(config.matcher).toEqual([
      "/dashboard/:path*",
      "/journal/:path*",
      "/calendar/:path*",
      "/review/:path*",
      "/analytics/:path*",
      "/settings/:path*",
    ]);
  });
});
