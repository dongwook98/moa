import { describe, expect, it } from "vitest";

import { hasUnsavedChanges, type FormSnapshot } from "./form-snapshot";

const saved: FormSnapshot = {
  title: "React Query 캐시",
  studyDate: "2026-12-15",
  durationMinutes: 90,
  understandingLevel: 3,
  categoryId: "category-1",
  tagNames: ["React", "캐시"],
  body: "staleTime과 gcTime의 차이\n무효화 순서",
};

describe("hasUnsavedChanges", () => {
  it("저장한 값과 같으면 변경 없음", () => {
    expect(hasUnsavedChanges(saved, { ...saved })).toBe(false);
  });

  it("분야를 바꾸거나 없애면 변경으로 본다", () => {
    expect(
      hasUnsavedChanges(saved, { ...saved, categoryId: "category-2" }),
    ).toBe(true);
    expect(hasUnsavedChanges(saved, { ...saved, categoryId: null })).toBe(true);
  });

  it("제목은 서버처럼 앞뒤 공백을 무시하고 비교한다", () => {
    expect(
      hasUnsavedChanges(saved, { ...saved, title: "  React Query 캐시 " }),
    ).toBe(false);
    expect(hasUnsavedChanges(saved, { ...saved, title: "React Query" })).toBe(
      true,
    );
  });

  it("태그는 순서·대소문자·앞뒤 공백을 무시한다", () => {
    expect(
      hasUnsavedChanges(saved, { ...saved, tagNames: [" 캐시", "react"] }),
    ).toBe(false);
    expect(hasUnsavedChanges(saved, { ...saved, tagNames: ["React"] })).toBe(
      true,
    );
    expect(
      hasUnsavedChanges(saved, {
        ...saved,
        tagNames: ["React", "캐시", "TanStack"],
      }),
    ).toBe(true);
  });

  it("본문은 공백까지 그대로 비교한다", () => {
    expect(
      hasUnsavedChanges(saved, { ...saved, body: `${saved.body}\n` }),
    ).toBe(true);
  });

  it("날짜·학습 시간·이해도 변경을 잡는다", () => {
    expect(
      hasUnsavedChanges(saved, { ...saved, studyDate: "2026-12-14" }),
    ).toBe(true);
    expect(hasUnsavedChanges(saved, { ...saved, durationMinutes: null })).toBe(
      true,
    );
    expect(
      hasUnsavedChanges(saved, { ...saved, understandingLevel: null }),
    ).toBe(true);
  });

  it("숫자가 아닌 학습 시간 입력끼리는 같다고 본다", () => {
    const invalid = { ...saved, durationMinutes: Number.NaN };
    expect(hasUnsavedChanges(invalid, { ...invalid })).toBe(false);
    expect(hasUnsavedChanges(saved, invalid)).toBe(true);
  });
});
