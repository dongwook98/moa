import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { db } from "@/lib/db";

import { authCall, signUp } from "./helpers";
import { smtpSendMail as sendMail } from "./smtp-mock";

function loggedText(spy: { mock: { calls: unknown[][] } }) {
  return spy.mock.calls
    .flat()
    .map((arg) => (arg instanceof Error ? `${arg.message}` : String(arg)))
    .join("\n");
}

describe("메일 발송 실패", () => {
  let consoleError: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.stubEnv("SMTP_USER", "moa.app@gmail.com");
    vi.stubEnv("SMTP_PASSWORD", "app-password");
    // SMTP 서버가 수신 주소를 거부하는 상황. 응답 메시지에 수신 주소가 들어 있다.
    sendMail.mockRejectedValue(
      Object.assign(new Error("550 Recipient rejected: fail@example.com"), {
        code: "EENVELOPE",
      }),
    );
    consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    consoleError.mockRestore();
  });

  it("인증 메일 발송이 실패해도 가입은 성공하고 세션이 생긴다 (soft 인증)", async () => {
    const res = await signUp({ email: "fail@example.com" });

    expect(res.status).toBe(200);
    expect(res.cookie).toContain("better-auth.session_token=");
    expect(sendMail).toHaveBeenCalledTimes(1);
    expect(
      await db.user.findMany({ select: { email: true, emailVerified: true } }),
    ).toEqual([{ email: "fail@example.com", emailVerified: false }]);

    const logged = loggedText(consoleError);
    expect(logged).toContain("SMTP send failed: EENVELOPE");
    expect(logged).not.toContain("fail@example.com");
  });

  it("재설정 메일 발송이 실패해도 응답은 같고 오류는 로그에만 남는다", async () => {
    await signUp({ email: "fail@example.com" });
    sendMail.mockClear();
    consoleError.mockClear();

    const res = await authCall("POST", "/request-password-reset", {
      email: "fail@example.com",
      redirectTo: "/reset-password",
    });

    // 가입 여부를 드러내지 않도록 Better Auth는 발송 결과와 무관하게 같은 응답을 준다.
    expect(res.status).toBe(200);
    expect(sendMail).toHaveBeenCalledTimes(1);
    const logged = loggedText(consoleError);
    expect(logged).toContain("SMTP send failed: EENVELOPE");
    expect(logged).not.toContain("fail@example.com");
  });
});
