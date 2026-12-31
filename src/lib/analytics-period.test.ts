import { describe, expect, it } from "vitest";

import { resolveRanges } from "./analytics-period";

describe("resolveRanges", () => {
  const today = "2026-12-16"; // 수요일

  it("이번 주는 월~일, 이전 기간은 지난주", () => {
    expect(resolveRanges({ preset: "week" }, today)).toEqual({
      range: { from: "2026-12-14", to: "2026-12-20" },
      previousRange: { from: "2026-12-07", to: "2026-12-13" },
    });
  });

  it("이번 달은 1일~말일, 이전 기간은 지난 달력월", () => {
    expect(resolveRanges({ preset: "month" }, today)).toEqual({
      range: { from: "2026-12-01", to: "2026-12-31" },
      previousRange: { from: "2026-11-01", to: "2026-11-30" },
    });
    expect(resolveRanges({ preset: "month" }, "2026-03-31")).toEqual({
      range: { from: "2026-03-01", to: "2026-03-31" },
      previousRange: { from: "2026-02-01", to: "2026-02-28" },
    });
    expect(resolveRanges({ preset: "month" }, "2027-01-05")).toEqual({
      range: { from: "2027-01-01", to: "2027-01-31" },
      previousRange: { from: "2026-12-01", to: "2026-12-31" },
    });
  });

  it("최근 30일은 오늘 포함 30일, 이전 기간은 그 앞 30일", () => {
    expect(resolveRanges({ preset: "30d" }, today)).toEqual({
      range: { from: "2026-11-17", to: "2026-12-16" },
      previousRange: { from: "2026-10-18", to: "2026-11-16" },
    });
  });

  it("직접 선택은 같은 길이의 직전 기간", () => {
    expect(
      resolveRanges(
        { preset: "custom", from: "2026-12-10", to: "2026-12-12" },
        today,
      ),
    ).toEqual({
      range: { from: "2026-12-10", to: "2026-12-12" },
      previousRange: { from: "2026-12-07", to: "2026-12-09" },
    });
  });
});
