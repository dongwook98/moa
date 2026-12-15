import { describe, expect, it } from "vitest";
import type { z } from "zod";

import {
  editorDocumentSchema,
  journalInputSchema,
  journalListQuerySchema,
  journalPatchSchema,
} from "./journal";

const emptyDoc = { type: "doc", version: 1, blocks: [] };

const valid = {
  title: "  클로저  ",
  studyDate: "2026-12-11",
  durationMinutes: 90,
  categoryId: null,
  tagNames: ["JavaScript", " 함수 "],
  understandingLevel: 3,
  content: emptyDoc,
  review: { nextReviewDate: "2026-12-14" },
};

function fieldErrors(input: unknown) {
  const result = journalInputSchema.safeParse(input);
  if (result.success) return [];
  return result.error.issues.map((issue) => issue.path.join("."));
}

describe("journalInputSchema", () => {
  it("올바른 입력을 받고 제목·태그의 앞뒤 공백을 지운다", () => {
    const parsed = journalInputSchema.parse(valid);
    expect(parsed.title).toBe("클로저");
    expect(parsed.tagNames).toEqual(["JavaScript", "함수"]);
  });

  it("빈 제목, 시간·이해도·분야·복습 미입력을 허용한다", () => {
    expect(
      fieldErrors({
        ...valid,
        title: "   ",
        durationMinutes: null,
        understandingLevel: null,
        categoryId: null,
        tagNames: [],
        review: null,
      }),
    ).toEqual([]);
  });

  it("제목은 200자까지", () => {
    expect(fieldErrors({ ...valid, title: "가".repeat(200) })).toEqual([]);
    expect(fieldErrors({ ...valid, title: "가".repeat(201) })).toEqual([
      "title",
    ]);
  });

  it("학습 시간은 0~1440 정수", () => {
    expect(fieldErrors({ ...valid, durationMinutes: 0 })).toEqual([]);
    expect(fieldErrors({ ...valid, durationMinutes: 1440 })).toEqual([]);
    expect(fieldErrors({ ...valid, durationMinutes: -1 })).toEqual([
      "durationMinutes",
    ]);
    expect(fieldErrors({ ...valid, durationMinutes: 1441 })).toEqual([
      "durationMinutes",
    ]);
    expect(fieldErrors({ ...valid, durationMinutes: 1.5 })).toEqual([
      "durationMinutes",
    ]);
  });

  it("이해도는 1~5 정수", () => {
    expect(fieldErrors({ ...valid, understandingLevel: 0 })).toEqual([
      "understandingLevel",
    ]);
    expect(fieldErrors({ ...valid, understandingLevel: 6 })).toEqual([
      "understandingLevel",
    ]);
  });

  it("학습일·복습일은 실제 날짜여야 한다", () => {
    expect(fieldErrors({ ...valid, studyDate: "2026-02-30" })).toEqual([
      "studyDate",
    ]);
    expect(
      fieldErrors({ ...valid, review: { nextReviewDate: "12/14" } }),
    ).toEqual(["review.nextReviewDate"]);
  });

  it("분야 id는 UUID", () => {
    expect(fieldErrors({ ...valid, categoryId: "abc" })).toEqual([
      "categoryId",
    ]);
  });

  it("태그는 10개까지, 각 1~50자", () => {
    const ten = Array.from({ length: 10 }, (_, i) => `태그${i}`);
    expect(fieldErrors({ ...valid, tagNames: ten })).toEqual([]);
    expect(fieldErrors({ ...valid, tagNames: [...ten, "하나 더"] })).toEqual([
      "tagNames",
    ]);
    expect(fieldErrors({ ...valid, tagNames: ["  "] })).toEqual(["tagNames.0"]);
    expect(fieldErrors({ ...valid, tagNames: ["가".repeat(51)] })).toEqual([
      "tagNames.0",
    ]);
  });

  it("필수 필드가 빠지면 거부한다", () => {
    const withoutDate: Record<string, unknown> = { ...valid };
    delete withoutDate.studyDate;
    expect(fieldErrors(withoutDate)).toEqual(["studyDate"]);
  });
});

describe("editorDocumentSchema", () => {
  it("doc·version 1·블록 배열 형태만 받는다", () => {
    expect(editorDocumentSchema.safeParse(emptyDoc).success).toBe(true);
    expect(
      editorDocumentSchema.safeParse({ ...emptyDoc, version: 2 }).success,
    ).toBe(false);
    expect(
      editorDocumentSchema.safeParse({ type: "doc", version: 1 }).success,
    ).toBe(false);
    expect(
      editorDocumentSchema.safeParse({ ...emptyDoc, blocks: ["text"] }).success,
    ).toBe(false);
  });

  it("직렬화 크기가 1MB를 넘으면 거부한다", () => {
    const block = (text: string) => ({
      id: "b1",
      type: "paragraph",
      content: [{ type: "text", text }],
    });
    const small = { ...emptyDoc, blocks: [block("가".repeat(1000))] };
    // 한글은 UTF-8로 3바이트다. 문자 수가 아니라 바이트 수로 잰다.
    const large = { ...emptyDoc, blocks: [block("가".repeat(350_000))] };
    expect(editorDocumentSchema.safeParse(small).success).toBe(true);
    expect(editorDocumentSchema.safeParse(large).success).toBe(false);
  });
});

describe("journalPatchSchema", () => {
  it("일부 필드만 보내도 되고 expectedUpdatedAt은 필수", () => {
    expect(
      journalPatchSchema.safeParse({
        title: "새 제목",
        expectedUpdatedAt: "2026-12-11T03:20:00.000Z",
      }).success,
    ).toBe(true);
    expect(journalPatchSchema.safeParse({ title: "새 제목" }).success).toBe(
      false,
    );
  });

  it("review는 받지 않는다", () => {
    const parsed = journalPatchSchema.parse({
      review: null,
      expectedUpdatedAt: "2026-12-11T03:20:00.000Z",
    });
    expect("review" in parsed).toBe(false);
  });
});

describe("journalListQuerySchema", () => {
  const UUID = "11111111-1111-4111-8111-111111111111";
  const accepts = (input: Record<string, string>) =>
    journalListQuerySchema.safeParse(input).success;

  it("기본값은 page 1, 학습일순", () => {
    expect(journalListQuerySchema.parse({})).toEqual({
      page: 1,
      sort: "studyDate",
    });
    expect(journalListQuerySchema.parse({ page: "3" })).toMatchObject({
      page: 3,
    });
  });

  it("1보다 작거나 정수가 아닌 page는 거부한다", () => {
    expect(accepts({ page: "0" })).toBe(false);
    expect(accepts({ page: "abc" })).toBe(false);
  });

  it("필터·검색·정렬 값을 읽는다", () => {
    expect(
      journalListQuerySchema.parse({
        q: "클로저",
        from: "2026-12-01",
        to: "2026-12-31",
        categoryId: UUID,
        tagId: UUID,
        sort: "updatedAt",
      }),
    ).toEqual({
      page: 1,
      q: "클로저",
      from: "2026-12-01",
      to: "2026-12-31",
      categoryId: UUID,
      tagId: UUID,
      sort: "updatedAt",
    });
    expect(journalListQuerySchema.parse({ categoryId: "none" })).toMatchObject({
      categoryId: "none",
    });
  });

  it("검색어는 앞뒤 공백을 지우고, 비면 검색하지 않는다. 100자를 넘으면 거부한다", () => {
    expect(journalListQuerySchema.parse({ q: "  클로저 " }).q).toBe("클로저");
    expect(journalListQuerySchema.parse({ q: "   " }).q).toBeUndefined();
    expect(accepts({ q: "가".repeat(100) })).toBe(true);
    expect(accepts({ q: "가".repeat(101) })).toBe(false);
  });

  it("기간은 하루만 고를 수 있고, 시작일이 종료일보다 늦으면 거부한다", () => {
    expect(accepts({ from: "2026-12-11", to: "2026-12-11" })).toBe(true);
    expect(accepts({ from: "2026-12-12", to: "2026-12-11" })).toBe(false);
    expect(accepts({ from: "2026-12-12" })).toBe(true);
    expect(accepts({ to: "2026-12-11" })).toBe(true);
  });

  it("알 수 없는 값은 거부한다", () => {
    expect(accepts({ from: "2026-02-30" })).toBe(false);
    expect(accepts({ to: "12/11" })).toBe(false);
    expect(accepts({ categoryId: "uncategorized" })).toBe(false);
    expect(accepts({ tagId: "none" })).toBe(false);
    expect(accepts({ sort: "title" })).toBe(false);
  });
});

describe("오류 메시지", () => {
  function messages(
    input: unknown,
    schema: z.ZodType = journalInputSchema,
  ): Record<string, string> {
    const result = schema.safeParse(input);
    return result.success
      ? {}
      : Object.fromEntries(
          result.error.issues.map((issue) => [
            issue.path.join("."),
            issue.message,
          ]),
        );
  }

  it("숫자가 아닌 학습 시간, 범위 밖 이해도, 잘못된 문서도 해요체로 안내한다", () => {
    const result = messages({
      ...valid,
      durationMinutes: Number("abc"),
      understandingLevel: 6,
      content: { type: "doc", version: 2, blocks: [] },
    });
    for (const message of Object.values(result)) {
      expect(message).toMatch(/요\.$/);
    }
    // 본문 오류는 내부 구조를 드러내지 않고 content 한 곳에 낸다.
    expect(Object.keys(result).sort()).toEqual([
      "content",
      "durationMinutes",
      "understandingLevel",
    ]);
  });

  it("expectedUpdatedAt 형식 오류도 해요체", () => {
    const result = messages({ expectedUpdatedAt: "어제" }, journalPatchSchema);
    expect(result.expectedUpdatedAt).toMatch(/요\.$/);
  });
});
