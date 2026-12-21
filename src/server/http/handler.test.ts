import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import type { CurrentUser } from "@/lib/auth";

import { ApiError } from "./errors";
import { parseJsonBody, withAuth } from "./handler";

const getCurrentUser = vi.fn<() => Promise<CurrentUser | null>>();
vi.mock("@/lib/auth/session", () => ({
  getCurrentUser: () => getCurrentUser(),
}));

const user = {
  id: "u1",
  email: "a@example.com",
  name: "모아",
  isDemo: false,
} as CurrentUser;
const noParams = { params: Promise.resolve({}) };

function jsonRequest(body: string, contentType = "application/json") {
  return new Request("http://localhost/api/x", {
    method: "POST",
    headers: { "content-type": contentType },
    body,
  });
}

async function errorOf(response: Response) {
  return {
    status: response.status,
    body: (await response.json()) as { error: unknown },
  };
}

describe("withAuth", () => {
  beforeEach(() => {
    getCurrentUser.mockReset();
    getCurrentUser.mockResolvedValue(user);
  });

  it("세션이 없으면 401 UNAUTHENTICATED", async () => {
    getCurrentUser.mockResolvedValue(null);
    const handler = vi.fn();
    const response = await withAuth(handler)(
      new Request("http://localhost/api/x"),
      noParams,
    );

    expect(await errorOf(response)).toEqual({
      status: 401,
      body: {
        error: { code: "UNAUTHENTICATED", message: "로그인이 필요해요." },
      },
    });
    expect(handler).not.toHaveBeenCalled();
  });

  it("현재 사용자와 params를 handler에 넘긴다", async () => {
    const route = withAuth<{ id: string }>(async ({ user, params }) =>
      Response.json({ userId: user.id, id: params.id }),
    );
    const response = await route(new Request("http://localhost/api/x/1"), {
      params: Promise.resolve({ id: "j1" }),
    });

    expect(await response.json()).toEqual({ userId: "u1", id: "j1" });
  });

  it("JSON이 아닌 변경 요청은 415 UNSUPPORTED_MEDIA_TYPE", async () => {
    const handler = vi.fn();
    const response = await withAuth(handler)(
      jsonRequest("a=1", "text/plain"),
      noParams,
    );

    const { status, body } = await errorOf(response);
    expect(status).toBe(415);
    expect(body.error).toMatchObject({ code: "UNSUPPORTED_MEDIA_TYPE" });
    expect(handler).not.toHaveBeenCalled();
  });

  it("본문 없는 DELETE는 Content-Type을 요구하지 않는다", async () => {
    const route = withAuth(async () => new Response(null, { status: 204 }));
    const response = await route(
      new Request("http://localhost/api/x", { method: "DELETE" }),
      noParams,
    );

    expect(response.status).toBe(204);
  });

  it("서버가 빈 본문 스트림을 붙여도 길이 헤더가 없으면 본문 없는 요청으로 본다", async () => {
    // Next 서버는 본문 없는 DELETE에도 빈 ReadableStream을 붙인다.
    const route = withAuth(async () => new Response(null, { status: 204 }));
    const response = await route(
      new Request("http://localhost/api/x", {
        method: "DELETE",
        body: new ReadableStream(),
        duplex: "half",
      } as RequestInit),
      noParams,
    );

    expect(response.status).toBe(204);
  });

  it("chunked 본문은 길이 헤더가 없어도 Content-Type을 확인한다", async () => {
    const route = withAuth(async () => new Response(null, { status: 204 }));
    const response = await route(
      new Request("http://localhost/api/x", {
        method: "POST",
        headers: {
          "transfer-encoding": "chunked",
          "content-type": "text/plain",
        },
        body: new ReadableStream(),
        duplex: "half",
      } as RequestInit),
      noParams,
    );

    expect(response.status).toBe(415);
  });

  it("ApiError는 상태 코드와 형식을 유지한다", async () => {
    const route = withAuth(async () => {
      throw new ApiError("NOT_FOUND");
    });
    const response = await route(
      new Request("http://localhost/api/x"),
      noParams,
    );

    expect(await errorOf(response)).toEqual({
      status: 404,
      body: { error: { code: "NOT_FOUND", message: "찾을 수 없어요." } },
    });
  });

  it("예상하지 못한 오류는 500 INTERNAL이고 원래 메시지를 노출하지 않는다", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const route = withAuth(async () => {
      throw new Error("본문: 비밀 학습 기록");
    });
    const response = await route(
      new Request("http://localhost/api/x"),
      noParams,
    );

    const { status, body } = await errorOf(response);
    expect(status).toBe(500);
    expect(body.error).toMatchObject({ code: "INTERNAL" });
    expect(JSON.stringify(body)).not.toContain("비밀 학습 기록");
    expect(consoleError.mock.calls.flat().join(" ")).not.toContain(
      "비밀 학습 기록",
    );
    consoleError.mockRestore();
  });
});

describe("parseJsonBody", () => {
  const schema = z.object({
    name: z.string().min(1, "이름을 입력해 주세요.").max(30),
  });

  it("검증을 통과하면 파싱된 값을 돌려준다", async () => {
    await expect(
      parseJsonBody(jsonRequest('{"name":"모아"}'), schema),
    ).resolves.toEqual({
      name: "모아",
    });
  });

  it("JSON 파싱 실패는 400 BAD_REQUEST", async () => {
    await expect(parseJsonBody(jsonRequest("{"), schema)).rejects.toMatchObject(
      {
        status: 400,
        code: "BAD_REQUEST",
      },
    );
  });

  it("검증 실패는 422 VALIDATION_FAILED와 필드별 메시지", async () => {
    await expect(
      parseJsonBody(jsonRequest('{"name":""}'), schema),
    ).rejects.toMatchObject({
      status: 422,
      code: "VALIDATION_FAILED",
      fields: { name: "이름을 입력해 주세요." },
    });
  });
});
