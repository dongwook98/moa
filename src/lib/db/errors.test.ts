import { describe, expect, it } from "vitest";

import { Prisma } from "@/generated/prisma/client";

import { isUniqueViolation } from "./errors";

function knownError(code: string) {
  return new Prisma.PrismaClientKnownRequestError("요청 실패", {
    code,
    clientVersion: "test",
  });
}

describe("isUniqueViolation", () => {
  it("고유 제약 위반(P2002)이면 true", () => {
    expect(isUniqueViolation(knownError("P2002"))).toBe(true);
  });

  it("다른 Prisma 오류와 일반 오류는 false", () => {
    expect(isUniqueViolation(knownError("P2025"))).toBe(false);
    expect(isUniqueViolation(new Error("P2002"))).toBe(false);
    expect(isUniqueViolation({ code: "P2002" })).toBe(false);
    expect(isUniqueViolation(null)).toBe(false);
  });
});
