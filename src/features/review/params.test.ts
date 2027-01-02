import { describe, expect, it } from "vitest";

import { parseReviewParams } from "./params";

describe("parseReviewParams", () => {
  it("tab·page를 읽는다", () => {
    expect(parseReviewParams({ tab: "upcoming", page: "3" })).toEqual({
      tab: "upcoming",
      page: 3,
    });
  });

  it("값이 없으면 오늘 탭 1페이지", () => {
    expect(parseReviewParams({})).toEqual({ tab: "today", page: 1 });
  });

  it("잘못된 값은 오늘 탭 1페이지로 본다", () => {
    expect(parseReviewParams({ tab: "soon" })).toEqual({
      tab: "today",
      page: 1,
    });
    expect(parseReviewParams({ tab: "done", page: "0" })).toEqual({
      tab: "today",
      page: 1,
    });
  });

  it("같은 이름이 여러 번 오면(배열) 무시한다", () => {
    expect(parseReviewParams({ tab: ["done", "today"], page: "2" })).toEqual({
      tab: "today",
      page: 2,
    });
  });
});
