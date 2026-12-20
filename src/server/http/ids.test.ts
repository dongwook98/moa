import { describe, expect, it } from "vitest";

import { ApiError } from "./errors";
import { assertUuidOr404 } from "./ids";

describe("assertUuidOr404", () => {
  it("UUID면 통과시킨다", () => {
    expect(() =>
      assertUuidOr404("0b6f8a52-3c1d-4e2f-9a7b-1c2d3e4f5a6b"),
    ).not.toThrow();
  });

  it.each(["", "abc", "123", "0b6f8a52-3c1d-4e2f-9a7b"])(
    "UUID가 아니면 404 NOT_FOUND (%j)",
    (id) => {
      expect(() => assertUuidOr404(id)).toThrow(ApiError);
      try {
        assertUuidOr404(id);
      } catch (error) {
        expect(error).toMatchObject({ code: "NOT_FOUND", status: 404 });
      }
    },
  );
});
