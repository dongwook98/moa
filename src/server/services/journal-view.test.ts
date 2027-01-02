import { describe, expect, it } from "vitest";

import { isoDateToDbDate } from "@/lib/dates";

import {
  currentUnderstanding,
  toJournalDetail,
  toJournalSummary,
  type JournalDetailRow,
} from "./journal-view";

const TODAY = "2026-12-11";

function row(overrides: Partial<JournalDetailRow> = {}): JournalDetailRow {
  return {
    id: "j1",
    title: "클로저",
    studyDate: isoDateToDbDate("2026-12-08"),
    durationMinutes: 60,
    understandingLevel: 2,
    content: { type: "doc", version: 1, blocks: [] },
    createdAt: new Date("2026-12-08T01:00:00.000Z"),
    updatedAt: new Date("2026-12-08T02:00:00.000Z"),
    category: { id: "c1", name: "JavaScript", color: "sage" },
    tags: [{ tag: { id: "t1", name: "함수" } }],
    reviewSchedule: { nextReviewDate: isoDateToDbDate("2026-12-11") },
    reviewSessions: [],
    ...overrides,
  };
}

describe("currentUnderstanding", () => {
  it("복습 이력이 없으면 작성 당시 이해도", () => {
    expect(currentUnderstanding(2, [])).toBe(2);
  });

  it("가장 최근 복습의 이해도를 쓰고, 이해도를 남기지 않은 복습은 건너뛴다", () => {
    expect(
      currentUnderstanding(2, [
        { understandingLevel: null },
        { understandingLevel: 4 },
        { understandingLevel: 3 },
      ]),
    ).toBe(4);
    expect(currentUnderstanding(2, [{ understandingLevel: null }])).toBe(2);
  });
});

describe("toJournalSummary", () => {
  it("API 형식으로 바꾼다", () => {
    expect(toJournalSummary(row(), TODAY)).toEqual({
      id: "j1",
      title: "클로저",
      studyDate: "2026-12-08",
      durationMinutes: 60,
      category: { id: "c1", name: "JavaScript", color: "sage" },
      tags: [{ id: "t1", name: "함수" }],
      understanding: { initial: 2, current: 2 },
      review: { nextReviewDate: "2026-12-11", overdueDays: 0 },
      updatedAt: "2026-12-08T02:00:00.000Z",
    });
  });

  it("지연 일수는 오늘 - 복습일, 미래 복습일은 0", () => {
    const overdue = row({
      reviewSchedule: { nextReviewDate: isoDateToDbDate("2026-12-08") },
    });
    const upcoming = row({
      reviewSchedule: { nextReviewDate: isoDateToDbDate("2026-12-20") },
    });
    expect(toJournalSummary(overdue, TODAY).review?.overdueDays).toBe(3);
    expect(toJournalSummary(upcoming, TODAY).review?.overdueDays).toBe(0);
  });

  it("분야·복습 일정이 없으면 null", () => {
    const summary = toJournalSummary(
      row({ category: null, reviewSchedule: null }),
      TODAY,
    );
    expect(summary.category).toBeNull();
    expect(summary.review).toBeNull();
  });
});

describe("toJournalDetail", () => {
  it("본문·생성 시각·복습 이력(최신순)을 더한다", () => {
    const detail = toJournalDetail(
      row({
        reviewSessions: [
          {
            id: "s2",
            reviewedAt: new Date("2026-12-10T09:00:00.000Z"),
            understandingLevel: 4,
            memo: "다시 봄",
            nextReviewDate: null,
          },
        ],
      }),
      TODAY,
    );
    expect(detail.content).toEqual({ type: "doc", version: 1, blocks: [] });
    expect(detail.createdAt).toBe("2026-12-08T01:00:00.000Z");
    expect(detail.understanding).toEqual({ initial: 2, current: 4 });
    expect(detail.reviewSessions).toEqual([
      {
        id: "s2",
        reviewedAt: "2026-12-10T09:00:00.000Z",
        understandingLevel: 4,
        memo: "다시 봄",
        nextReviewDate: null,
      },
    ]);
  });
});
