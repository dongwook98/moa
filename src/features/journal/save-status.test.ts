import { describe, expect, it } from "vitest";

import { deriveSaveStatus } from "./save-status";

const base = {
  pending: false,
  error: null,
  dirty: false,
  savedOnce: false,
} as const;

describe("deriveSaveStatus", () => {
  it("아무것도 하지 않았으면 표시하지 않는다", () => {
    expect(deriveSaveStatus(base)).toBe("idle");
    expect(deriveSaveStatus({ ...base, dirty: true })).toBe("idle");
  });

  it("요청 중이면 다른 상태보다 저장 중이 먼저다", () => {
    expect(
      deriveSaveStatus({
        ...base,
        pending: true,
        error: "failed",
        dirty: true,
      }),
    ).toBe("saving");
  });

  it("저장 후 고치지 않았으면 저장됨, 다시 고치면 표시를 지운다", () => {
    expect(deriveSaveStatus({ ...base, savedOnce: true })).toBe("saved");
    expect(deriveSaveStatus({ ...base, savedOnce: true, dirty: true })).toBe(
      "idle",
    );
  });

  it("로그인 만료는 저장 실패로 보여 준다", () => {
    expect(deriveSaveStatus({ ...base, error: "expired", dirty: true })).toBe(
      "failed",
    );
  });

  it("실패와 충돌은 이어서 고쳐도 다음 저장 시도 전까지 남는다", () => {
    expect(deriveSaveStatus({ ...base, error: "failed", dirty: true })).toBe(
      "failed",
    );
    expect(deriveSaveStatus({ ...base, error: "conflict", dirty: true })).toBe(
      "conflict",
    );
  });
});
