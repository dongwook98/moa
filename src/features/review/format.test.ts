import { describe, expect, it } from "vitest";

import { groupUpcomingByWeek } from "./format";

const item = (id: string, nextReviewDate: string) => ({
  id,
  review: { nextReviewDate, overdueDays: 0 },
});

describe("groupUpcomingByWeek", () => {
  // 2026-12-16(수) 기준: 이번 주 12/14~12/20, 다음 주 12/21~12/27
  const today = "2026-12-16";

  it("이번 주·다음 주·이후로 묶고 순서를 유지한다", () => {
    const groups = groupUpcomingByWeek(
      [
        item("a", "2026-12-17"),
        item("b", "2026-12-20"),
        item("c", "2026-12-21"),
        item("d", "2026-12-27"),
        item("e", "2026-12-28"),
        item("f", "2027-02-01"),
      ],
      today,
    );
    expect(
      groups.map((g) => [g.label, g.items.map((i) => i.id)] as const),
    ).toEqual([
      ["이번 주", ["a", "b"]],
      ["다음 주", ["c", "d"]],
      ["이후", ["e", "f"]],
    ]);
  });

  it("빈 묶음은 뺀다", () => {
    const groups = groupUpcomingByWeek([item("a", "2026-12-30")], today);
    expect(groups.map((g) => g.label)).toEqual(["이후"]);
  });

  it("일요일이 오늘이면 내일(월)부터 다음 주다", () => {
    const groups = groupUpcomingByWeek([item("a", "2026-12-21")], "2026-12-20");
    expect(groups.map((g) => g.label)).toEqual(["다음 주"]);
  });
});
