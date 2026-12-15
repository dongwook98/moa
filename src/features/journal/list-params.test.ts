import { describe, expect, it } from "vitest";

import {
  clearFilters,
  hasFilters,
  listHref,
  parseListParams,
  toSearchParams,
  withFilters,
} from "./list-params";

const UUID = "11111111-1111-4111-8111-111111111111";
const DEFAULTS = { page: 1, sort: "studyDate" };

describe("parseListParams", () => {
  it("URLSearchParams와 서버 컴포넌트의 searchParams 객체를 같은 값으로 읽는다", () => {
    const expected = {
      page: 2,
      q: "클로저",
      categoryId: "none",
      tagId: UUID,
      sort: "updatedAt",
    };
    expect(
      parseListParams(
        new URLSearchParams(
          `q=클로저&categoryId=none&tagId=${UUID}&sort=updatedAt&page=2`,
        ),
      ),
    ).toMatchObject(expected);
    expect(
      parseListParams({
        q: "클로저",
        categoryId: "none",
        tagId: UUID,
        sort: "updatedAt",
        page: ["2", "3"],
        unknown: "x",
      }),
    ).toMatchObject(expected);
  });

  it("잘못된 URL은 기본 조건으로 본다", () => {
    expect(parseListParams(new URLSearchParams(""))).toMatchObject(DEFAULTS);
    expect(
      parseListParams(new URLSearchParams("from=2026-12-12&to=2026-12-11")),
    ).toEqual(parseListParams(new URLSearchParams("")));
    expect(parseListParams({ page: "abc", q: "react" })).toEqual(DEFAULTS);
  });
});

describe("toSearchParams · listHref", () => {
  it("기본값(1페이지, 학습일순)과 빈 값은 URL에 넣지 않는다", () => {
    expect(listHref(parseListParams({}))).toBe("/journal");
    expect(toSearchParams(parseListParams({ q: "  " })).toString()).toBe("");
  });

  it("URL → 조건 → URL 왕복이 같은 조건을 만든다", () => {
    const url = `q=%ED%81%B4%EB%A1%9C%EC%A0%80&from=2026-12-01&to=2026-12-31&categoryId=${UUID}&tagId=${UUID}&sort=updatedAt&page=3`;
    const params = parseListParams(new URLSearchParams(url));
    expect(toSearchParams(params).toString()).toBe(url);
    expect(listHref(params)).toBe(`/journal?${url}`);
  });
});

describe("withFilters · clearFilters · hasFilters", () => {
  const current = parseListParams({
    q: "react",
    tagId: UUID,
    sort: "updatedAt",
    page: "4",
  });

  it("필터·검색·정렬을 바꾸면 1페이지로 돌아간다", () => {
    expect(withFilters(current, { categoryId: "none" })).toMatchObject({
      page: 1,
      q: "react",
      categoryId: "none",
    });
    expect(withFilters(current, { sort: "studyDate" }).page).toBe(1);
  });

  it("값을 undefined로 주면 그 필터를 해제한다", () => {
    const next = withFilters(current, { tagId: undefined });
    expect(next.tagId).toBeUndefined();
    expect(toSearchParams(next).has("tagId")).toBe(false);
  });

  it("필터 초기화는 검색·기간·분야·태그를 지우고 정렬은 유지한다", () => {
    expect(hasFilters(current)).toBe(true);
    const cleared = clearFilters(current);
    expect(cleared).toMatchObject({ page: 1, sort: "updatedAt" });
    expect(hasFilters(cleared)).toBe(false);
    expect(hasFilters(parseListParams({ sort: "updatedAt" }))).toBe(false);
  });
});
