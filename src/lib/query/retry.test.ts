import { describe, expect, it } from "vitest";

import { ApiClientError } from "@/lib/api/client";

import { shouldRetryQuery } from "./retry";

describe("shouldRetryQuery", () => {
  it.each([
    [0, "NETWORK"],
    [500, "INTERNAL"],
    [503, "INTERNAL"],
  ])("%i %s은 1번만 다시 시도한다", (status, code) => {
    const error = new ApiClientError(status, code, "");
    expect(shouldRetryQuery(0, error)).toBe(true);
    expect(shouldRetryQuery(1, error)).toBe(false);
  });

  it.each([400, 401, 404, 409, 422, 429])(
    "%i은 다시 시도하지 않는다",
    (status) => {
      expect(shouldRetryQuery(0, new ApiClientError(status, "X", ""))).toBe(
        false,
      );
    },
  );

  it("API 오류가 아니면 다시 시도하지 않는다", () => {
    expect(shouldRetryQuery(0, new Error("db"))).toBe(false);
  });
});
