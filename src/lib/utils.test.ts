import { describe, expect, it } from "vitest";

import { cn } from "./utils";

describe("cn", () => {
  it("글자 크기 토큰과 글자 색을 둘 다 남긴다", () => {
    expect(cn("text-body text-text-muted")).toBe("text-body text-text-muted");
    expect(cn("text-card-title", "text-text")).toBe(
      "text-card-title text-text",
    );
  });

  it("뒤에 온 글자 크기·폭 토큰이 앞의 것을 덮는다", () => {
    expect(cn("text-caption", "text-body")).toBe("text-body");
    expect(cn("max-w-default", "max-w-wide")).toBe("max-w-wide");
  });
});
