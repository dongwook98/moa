import { describe, expect, it } from "vitest";

import {
  defaultReviewPreset,
  formatDuration,
  formatReviewedAt,
  formatStudyDate,
  parseDuration,
  reviewPresetDate,
  reviewStatus,
  splitDuration,
} from "./format";

describe("formatDuration", () => {
  it("분을 시간·분으로 쓴다", () => {
    expect(formatDuration(null)).toBe("시간 미입력");
    expect(formatDuration(0)).toBe("0분");
    expect(formatDuration(30)).toBe("30분");
    expect(formatDuration(60)).toBe("1시간");
    expect(formatDuration(90)).toBe("1시간 30분");
  });
});

describe("학습 시간 입력", () => {
  it("시간·분 칸을 분으로 합치고, 한 칸만 써도 된다", () => {
    expect(parseDuration("1", "30")).toBe(90);
    expect(parseDuration("2", "")).toBe(120);
    expect(parseDuration("", "45")).toBe(45);
    expect(parseDuration("0", "0")).toBe(0);
  });

  it("둘 다 비면 미입력(null)이다", () => {
    expect(parseDuration("", "")).toBeNull();
    expect(parseDuration(" ", "")).toBeNull();
  });

  it("숫자가 아니면 검증에서 걸리도록 NaN을 준다", () => {
    expect(parseDuration("한", "30")).toBeNaN();
  });

  it("저장된 분을 두 칸으로 나눈다", () => {
    expect(splitDuration(null)).toEqual({ hours: "", minutes: "" });
    expect(splitDuration(90)).toEqual({ hours: "1", minutes: "30" });
    expect(splitDuration(0)).toEqual({ hours: "0", minutes: "0" });
  });
});

describe("formatStudyDate", () => {
  it("달력 날짜를 시간대 영향 없이 한국어로 쓴다", () => {
    expect(formatStudyDate("2026-12-11")).toBe("12월 11일 (금)");
    expect(formatStudyDate("2026-12-11", { withYear: true })).toBe(
      "2026년 12월 11일 (금)",
    );
  });
});

describe("복습 프리셋", () => {
  it("이해도에 따라 기본 프리셋을 고른다(TECH_SPEC §3.3)", () => {
    expect(defaultReviewPreset(1)).toBe("3d");
    expect(defaultReviewPreset(2)).toBe("3d");
    expect(defaultReviewPreset(3)).toBe("3d");
    expect(defaultReviewPreset(null)).toBe("3d");
    expect(defaultReviewPreset(4)).toBe("2w");
    expect(defaultReviewPreset(5)).toBe("2w");
  });

  it("오늘 기준 날짜를 계산한다. 1달 후는 다음 달 같은 날, 없으면 그 달 마지막 날", () => {
    expect(reviewPresetDate("1d", "2026-12-31")).toBe("2027-01-01");
    expect(reviewPresetDate("3d", "2026-12-11")).toBe("2026-12-14");
    expect(reviewPresetDate("1w", "2026-12-11")).toBe("2026-12-18");
    expect(reviewPresetDate("2w", "2026-12-11")).toBe("2026-12-25");
    expect(reviewPresetDate("1m", "2026-12-11")).toBe("2027-01-11");
    expect(reviewPresetDate("1m", "2027-01-31")).toBe("2027-02-28");
  });
});

describe("reviewStatus", () => {
  it("복습 상태 칩 문구", () => {
    expect(reviewStatus(null)).toEqual({ tone: "none", label: "복습 없음" });
    expect(
      reviewStatus({ nextReviewDate: "2026-12-14", overdueDays: 0 }),
    ).toEqual({ tone: "upcoming", label: "12월 14일 복습" });
    expect(
      reviewStatus({ nextReviewDate: "2026-12-08", overdueDays: 3 }),
    ).toEqual({ tone: "overdue", label: "3일 지연" });
  });
});

describe("formatReviewedAt", () => {
  it("복습 시각(UTC)을 KST 달력 날짜로 보여 준다", () => {
    // KST 12월 11일 08:30 = UTC 12월 10일 23:30
    expect(formatReviewedAt("2026-12-10T23:30:00.000Z")).toBe("12월 11일");
    expect(formatReviewedAt("2026-12-11T14:59:00.000Z")).toBe("12월 11일");
    expect(formatReviewedAt("2026-12-11T15:00:00.000Z")).toBe("12월 12일");
  });
});
