import { describe, expect, it } from "vitest";

import { CATEGORY_COLORS } from "@/lib/categories";

import { suggestUnusedColor } from "./color";

describe("suggestUnusedColor", () => {
  it("쓰는 색이 없으면 첫 색을 돌려준다", () => {
    expect(suggestUnusedColor([])).toBe("sage");
  });

  it("쓰지 않은 첫 색을 돌려준다", () => {
    expect(suggestUnusedColor(["sage", "peach"])).toBe("honey");
    expect(suggestUnusedColor(["peach"])).toBe("sage");
  });

  it("모든 색을 쓰고 있으면 가장 적게 쓴 첫 색을 돌려준다", () => {
    const all = [...CATEGORY_COLORS];
    expect(suggestUnusedColor(all)).toBe("sage");
    expect(suggestUnusedColor([...all, "sage", "peach"])).toBe("honey");
  });

  it("알 수 없는 색 값은 무시한다", () => {
    expect(suggestUnusedColor(["#fff", "sage"])).toBe("peach");
  });
});
