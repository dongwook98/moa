import { describe, expect, it } from "vitest";

import { CATEGORY_COLORS } from "@/lib/categories";
import { addDays, daysBetween } from "@/lib/dates";
import { editorDocumentSchema } from "@/features/journal/editor-document/schema";

import { buildDemoSeed } from "./demo-seed";

const TODAY = "2026-12-15";
const seed = buildDemoSeed(TODAY);

describe("buildDemoSeed", () => {
  it("같은 날짜면 항상 같은 데이터를 만든다", () => {
    expect(buildDemoSeed(TODAY)).toEqual(seed);
  });

  it("최근 4~6주 범위에 기록이 흩어져 있다", () => {
    const dates = seed.journals.map((j) => j.studyDate);
    const oldest = dates.reduce((a, b) => (a < b ? a : b));
    const newest = dates.reduce((a, b) => (a > b ? a : b));

    expect(seed.journals.length).toBeGreaterThanOrEqual(20);
    expect(daysBetween(oldest, TODAY)).toBeGreaterThanOrEqual(28);
    expect(daysBetween(oldest, TODAY)).toBeLessThanOrEqual(42);
    expect(newest <= TODAY).toBe(true);
    // 대시보드 "오늘 현황"이 비지 않도록 오늘 기록도 있다.
    expect(dates).toContain(TODAY);
  });

  it("가입일은 가장 오래된 기록보다 앞선다", () => {
    const oldest = seed.journals
      .map((j) => j.studyDate)
      .reduce((a, b) => (a < b ? a : b));
    expect(seed.userCreatedOn < oldest).toBe(true);
  });

  it("분야 3~4개를 토큰 키 색으로 만들고 미분류 기록도 섞는다", () => {
    expect(seed.categories.length).toBeGreaterThanOrEqual(3);
    expect(seed.categories.length).toBeLessThanOrEqual(4);
    for (const category of seed.categories) {
      expect(CATEGORY_COLORS).toContain(category.color);
    }
    const keys = new Set(seed.categories.map((c) => c.key));
    for (const journal of seed.journals) {
      if (journal.categoryKey !== null) {
        expect(keys.has(journal.categoryKey)).toBe(true);
      }
    }
    expect(seed.journals.some((j) => j.categoryKey === null)).toBe(true);
  });

  it("태그가 기록에 연결된다", () => {
    const tagged = seed.journals.filter((j) => j.tagNames.length > 0);
    const tagNames = new Set(seed.journals.flatMap((j) => j.tagNames));
    expect(tagged.length).toBeGreaterThan(seed.journals.length / 2);
    expect(tagNames.size).toBeGreaterThanOrEqual(5);
  });

  it("시간·이해도 미입력 기록도 섞는다", () => {
    expect(seed.journals.some((j) => j.durationMinutes === null)).toBe(true);
    expect(seed.journals.some((j) => j.understandingLevel === null)).toBe(true);
  });

  it("복습 지연·오늘·예정·안 함이 섞인다", () => {
    const next = seed.journals.map((j) => j.nextReviewDate);
    expect(next.some((d) => d !== null && d < TODAY)).toBe(true);
    expect(next.some((d) => d === TODAY)).toBe(true);
    expect(next.some((d) => d !== null && d > TODAY)).toBe(true);
    expect(next.some((d) => d === null)).toBe(true);
  });

  it("복습 완료 이력은 학습일 이후, 오늘 이전에 있고 순서가 맞다", () => {
    const sessions = seed.journals.flatMap((j) =>
      j.sessions.map((s) => ({ ...s, studyDate: j.studyDate })),
    );
    expect(sessions.length).toBeGreaterThanOrEqual(5);
    for (const s of sessions) {
      expect(s.reviewedOn > s.studyDate).toBe(true);
      expect(s.reviewedOn < TODAY).toBe(true);
      if (s.nextReviewDate !== null) {
        expect(s.nextReviewDate > s.reviewedOn).toBe(true);
      }
    }
    // 복습을 마치고 종료한 기록도 있다.
    expect(
      seed.journals.some(
        (j) => j.sessions.length > 0 && j.nextReviewDate === null,
      ),
    ).toBe(true);
  });

  it("마지막 복습의 다음 복습일이 현재 일정과 같다", () => {
    for (const journal of seed.journals) {
      const last = journal.sessions.at(-1);
      if (last) expect(last.nextReviewDate).toBe(journal.nextReviewDate);
    }
  });

  it("본문은 저장 문서 스키마를 통과한다", () => {
    for (const journal of seed.journals) {
      expect(editorDocumentSchema.safeParse(journal.content).success).toBe(
        true,
      );
      expect(journal.title.length).toBeGreaterThan(0);
      expect(journal.title.length).toBeLessThanOrEqual(200);
    }
  });

  it("날짜가 바뀌면 상대 위치를 유지한 채 함께 움직인다", () => {
    const tomorrow = buildDemoSeed(addDays(TODAY, 1));
    expect(tomorrow.journals.map((j) => j.studyDate)).toEqual(
      seed.journals.map((j) => addDays(j.studyDate, 1)),
    );
  });
});
