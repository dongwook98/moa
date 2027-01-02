import { describe, expect, it } from "vitest";

import { parseAnalyticsParams, toSearchParams } from "./params";

describe("parseAnalyticsParams", () => {
  it("preset을 읽는다", () => {
    expect(parseAnalyticsParams({ preset: "30d" })).toEqual({ preset: "30d" });
  });

  it("값이 없으면 이번 주", () => {
    expect(parseAnalyticsParams({})).toEqual({ preset: "week" });
  });

  it("잘못된 값은 이번 주로 본다", () => {
    expect(parseAnalyticsParams({ preset: "year" })).toEqual({
      preset: "week",
    });
    expect(
      parseAnalyticsParams({ preset: "custom", from: "2026-12-10" }),
    ).toEqual({ preset: "week" });
  });

  it("배열 값은 무시한다", () => {
    expect(parseAnalyticsParams({ preset: ["month", "30d"] })).toEqual({
      preset: "week",
    });
  });

  it("직접 선택 기간은 URL로 썼다가 다시 읽어도 같다", () => {
    const params = {
      preset: "custom",
      from: "2026-12-01",
      to: "2026-12-17",
    } as const;
    const query = Object.fromEntries(toSearchParams(params));
    expect(query).toEqual({
      preset: "custom",
      from: "2026-12-01",
      to: "2026-12-17",
    });
    expect(parseAnalyticsParams(query)).toEqual(params);
  });
});
