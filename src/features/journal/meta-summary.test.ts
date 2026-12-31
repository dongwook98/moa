import { describe, expect, it } from "vitest";

import {
  formatMetaSummary,
  hasMetaErrors,
  shouldOpenMetaSheet,
} from "./meta-summary";

describe("formatMetaSummary", () => {
  it("날짜 · 분야 · 시간 · 이해도 순서로 쓴다", () => {
    expect(
      formatMetaSummary({
        studyDate: "2026-12-11",
        categoryName: "React",
        durationMinutes: 90,
        understandingLevel: 4,
      }),
    ).toBe("12월 11일 (금) · React · 1시간 30분 · 이해했어요");
  });

  it("고르지 않은 항목은 미입력으로 쓴다", () => {
    expect(
      formatMetaSummary({
        studyDate: "2026-12-11",
        categoryName: null,
        durationMinutes: null,
        understandingLevel: null,
      }),
    ).toBe("12월 11일 (금) · 미분류 · 시간 미입력 · 이해도 미입력");
  });

  it("입력 중인 잘못된 날짜와 시간도 오류 없이 보여 준다", () => {
    const base = {
      studyDate: "2026-12-11",
      categoryName: null,
      durationMinutes: null,
      understandingLevel: null,
    };
    expect(formatMetaSummary({ ...base, studyDate: "" })).toMatch(
      /^학습일 미입력 · /,
    );
    for (const durationMinutes of [Number.NaN, 1.5, -10]) {
      expect(formatMetaSummary({ ...base, durationMinutes })).toContain(
        " · 시간 확인 필요 · ",
      );
    }
  });
});

describe("메타 필드 오류", () => {
  it("메타 필드에 오류가 있는지 본다", () => {
    expect(hasMetaErrors({})).toBe(false);
    expect(hasMetaErrors({ title: "길어요" })).toBe(false);
    expect(hasMetaErrors({ title: "길어요", tagNames: "많아요" })).toBe(true);
  });

  it("메타 필드에만 오류가 있을 때 시트를 연다", () => {
    expect(shouldOpenMetaSheet({})).toBe(false);
    expect(shouldOpenMetaSheet({ durationMinutes: "숫자로" })).toBe(true);
    expect(shouldOpenMetaSheet({ review: "날짜", studyDate: "날짜" })).toBe(
      true,
    );
    expect(
      shouldOpenMetaSheet({ title: "길어요", durationMinutes: "숫자로" }),
    ).toBe(false);
    expect(shouldOpenMetaSheet({ content: "커요" })).toBe(false);
  });
});
