import { describe, expect, it } from "vitest";

import { barHeight, greetingLine } from "./format";

describe("barHeight", () => {
  it("이번 주 최댓값을 100%로 두고 비율로 그린다", () => {
    expect(barHeight(120, 120)).toBe(100);
    expect(barHeight(60, 120)).toBe(50);
  });

  it("기록이 없는 날과 0분만 있는 주는 바닥 높이", () => {
    expect(barHeight(0, 120)).toBe(8);
    expect(barHeight(0, 0)).toBe(8);
  });

  it("아주 짧은 날도 바닥 높이보다 낮아지지 않는다", () => {
    expect(barHeight(1, 600)).toBe(8);
  });
});

describe("greetingLine", () => {
  it("오늘 복습(지연 포함)이 있으면 개수를 알려 준다", () => {
    expect(greetingLine(3)).toBe("오늘 복습할 기록이 3개 있어요");
  });

  it("없거나 모르면 기본 문구", () => {
    expect(greetingLine(0)).toBe("작은 배움 하나를 함께 모아볼까요?");
    expect(greetingLine(null)).toBe("작은 배움 하나를 함께 모아볼까요?");
  });
});
