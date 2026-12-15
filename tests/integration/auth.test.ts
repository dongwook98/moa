import { describe, expect, it } from "vitest";

import { GET as getMeRoute } from "@/app/api/me/route";
import { db } from "@/lib/db";
import { testOutbox } from "@/lib/email";

import { authCall, nextIp, requestHeaders, signUp } from "./helpers";

const noParams = { params: Promise.resolve({}) };

async function callMe(cookie?: string) {
  requestHeaders.current = new Headers(cookie ? { cookie } : {});
  const response = await getMeRoute(
    new Request("http://localhost:3000/api/me"),
    noParams,
  );
  return {
    status: response.status,
    body: (await response.json()) as Record<string, unknown>,
  };
}

describe("이메일 가입·로그인·로그아웃", () => {
  it("가입하면 세션이 생기고 인증 메일을 보낸다", async () => {
    const res = await signUp({ email: "moa@example.com" });

    expect(res.status).toBe(200);
    expect(res.cookie).toContain("better-auth.session_token=");
    expect(testOutbox.map((m) => [m.to, m.subject])).toEqual([
      ["moa@example.com", "[moa] 이메일 주소 확인"],
    ]);

    const session = await authCall("GET", "/get-session", undefined, {
      cookie: res.cookie,
    });
    expect(session.body).toMatchObject({
      user: { email: "moa@example.com", emailVerified: false, isDemo: false },
    });
  });

  it("가입 요청으로 isDemo를 켤 수 없다", async () => {
    const res = await signUp({ email: "hacker@example.com", isDemo: true });

    // Better Auth는 input: false 필드를 거부하지 않고 무시한다.
    expect(
      await db.user.findMany({ select: { email: true, isDemo: true } }),
    ).toEqual(
      res.status === 200
        ? [{ email: "hacker@example.com", isDemo: false }]
        : [],
    );
  });

  it("비밀번호가 8자 미만이면 가입할 수 없다", async () => {
    const res = await signUp({
      email: "short@example.com",
      password: "1234567",
    });

    expect(res.status).toBe(400);
    expect(await db.user.count()).toBe(0);
  });

  it("로그인 → 세션 확인 → 로그아웃", async () => {
    await signUp({ email: "moa@example.com" });
    const ip = nextIp();

    const wrong = await authCall(
      "POST",
      "/sign-in/email",
      { email: "moa@example.com", password: "wrong-password" },
      { ip },
    );
    expect(wrong.status).toBe(401);

    const signIn = await authCall(
      "POST",
      "/sign-in/email",
      { email: "moa@example.com", password: "password123" },
      { ip },
    );
    expect(signIn.status).toBe(200);

    const before = await authCall("GET", "/get-session", undefined, {
      cookie: signIn.cookie,
    });
    expect(before.body).toMatchObject({ user: { email: "moa@example.com" } });

    const signOut = await authCall(
      "POST",
      "/sign-out",
      {},
      { cookie: signIn.cookie },
    );
    expect(signOut.status).toBe(200);

    const after = await authCall("GET", "/get-session", undefined, {
      cookie: signIn.cookie,
    });
    expect(after.body).toBeNull();
  });
});

describe("비밀번호 재설정", () => {
  it("가입하지 않은 이메일도 같은 응답이고 메일은 가입한 이메일에만 간다", async () => {
    await signUp({ email: "moa@example.com" });
    testOutbox.length = 0;
    const ip = nextIp();

    const known = await authCall(
      "POST",
      "/request-password-reset",
      { email: "moa@example.com", redirectTo: "/reset-password" },
      { ip },
    );
    const unknown = await authCall(
      "POST",
      "/request-password-reset",
      { email: "nobody@example.com", redirectTo: "/reset-password" },
      { ip },
    );

    expect(unknown.status).toBe(known.status);
    expect(unknown.body).toEqual(known.body);
    expect(testOutbox.map((m) => m.to)).toEqual(["moa@example.com"]);
  });

  it("메일의 토큰으로 비밀번호를 바꾸면 새 비밀번호로 로그인하고 기존 세션은 끊긴다", async () => {
    const signUpRes = await signUp({ email: "moa@example.com" });
    testOutbox.length = 0;

    await authCall("POST", "/request-password-reset", {
      email: "moa@example.com",
      redirectTo: "/reset-password",
    });
    const url = testOutbox[0]?.text.match(/https?:\/\/\S+/)?.[0];
    const token = url && new URL(url).pathname.split("/").pop();
    expect(token).toBeTruthy();

    const reset = await authCall("POST", "/reset-password", {
      newPassword: "new-password-456",
      token,
    });
    expect(reset.status).toBe(200);

    const oldSession = await authCall("GET", "/get-session", undefined, {
      cookie: signUpRes.cookie,
    });
    expect(oldSession.body).toBeNull();

    const ip = nextIp();
    const oldPassword = await authCall(
      "POST",
      "/sign-in/email",
      { email: "moa@example.com", password: "password123" },
      { ip },
    );
    expect(oldPassword.status).toBe(401);
    const newPassword = await authCall(
      "POST",
      "/sign-in/email",
      { email: "moa@example.com", password: "new-password-456" },
      { ip },
    );
    expect(newPassword.status).toBe(200);
  });
});

describe("rate limit", () => {
  it("같은 IP에서 로그인을 짧은 시간에 4번 시도하면 429 RATE_LIMITED와 Retry-After", async () => {
    const ip = nextIp();
    const attempt = () =>
      authCall(
        "POST",
        "/sign-in/email",
        { email: "a@example.com", password: "x".repeat(8) },
        { ip },
      );

    for (let i = 0; i < 3; i += 1) {
      expect((await attempt()).status).toBe(401);
    }
    const limited = await attempt();

    expect(limited.status).toBe(429);
    expect(limited.body).toMatchObject({ error: { code: "RATE_LIMITED" } });
    expect(Number(limited.headers.get("Retry-After"))).toBeGreaterThan(0);
  });

  it("같은 IP에서 가입을 짧은 시간에 4번 시도하면 429", async () => {
    const ip = nextIp();
    for (let i = 0; i < 3; i += 1) {
      expect((await signUp({ email: `user${i}@example.com` }, ip)).status).toBe(
        200,
      );
    }
    const limited = await signUp({ email: "user3@example.com" }, ip);

    expect(limited.status).toBe(429);
    expect(limited.body).toMatchObject({ error: { code: "RATE_LIMITED" } });
    expect(Number(limited.headers.get("Retry-After"))).toBeGreaterThan(0);
  });

  it("같은 IP에서 재설정 메일을 60초 안에 4번 요청하면 429", async () => {
    const ip = nextIp();
    const request = () =>
      authCall(
        "POST",
        "/request-password-reset",
        { email: "nobody@example.com", redirectTo: "/reset-password" },
        { ip },
      );
    for (let i = 0; i < 3; i += 1) {
      expect((await request()).status).toBe(200);
    }
    const limited = await request();

    expect(limited.status).toBe(429);
    expect(limited.body).toMatchObject({ error: { code: "RATE_LIMITED" } });
    expect(Number(limited.headers.get("Retry-After"))).toBeGreaterThan(0);
  });

  it("다른 IP는 제한을 공유하지 않는다", async () => {
    const ip = nextIp();
    for (let i = 0; i < 4; i += 1) {
      await authCall(
        "POST",
        "/sign-in/email",
        { email: "a@example.com", password: "x".repeat(8) },
        { ip },
      );
    }
    const other = await authCall(
      "POST",
      "/sign-in/email",
      { email: "a@example.com", password: "x".repeat(8) },
      { ip: nextIp() },
    );

    expect(other.status).toBe(401);
  });
});

describe("GET /api/me", () => {
  it("세션이 없으면 401", async () => {
    expect(await callMe()).toEqual({
      status: 401,
      body: {
        error: { code: "UNAUTHENTICATED", message: "로그인이 필요해요." },
      },
    });
  });

  it("로그인 사용자의 정보를 돌려준다", async () => {
    const { cookie } = await signUp({ email: "moa@example.com", name: "모아" });

    const me = await callMe(cookie);

    expect(me.status).toBe(200);
    expect(me.body).toEqual({
      id: expect.any(String),
      email: "moa@example.com",
      name: "모아",
      isDemo: false,
      hasPassword: true,
    });
  });
});
