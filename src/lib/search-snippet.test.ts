import { describe, expect, it } from "vitest";

import { makeSnippet, splitByQuery } from "./search-snippet";

describe("makeSnippet", () => {
  it("검색어가 비었거나 일치하지 않으면 null", () => {
    expect(makeSnippet("클로저 정리", "")).toBeNull();
    expect(makeSnippet("클로저 정리", "스코프")).toBeNull();
    expect(makeSnippet("", "a")).toBeNull();
  });

  it("짧은 글은 말줄임 없이 그대로", () => {
    expect(makeSnippet("클로저는 스코프를 기억한다", "스코프")).toBe(
      "클로저는 스코프를 기억한다",
    );
  });

  it("대소문자를 가리지 않고 첫 일치를 잡는다", () => {
    expect(makeSnippet("Closure and closure", "CLOSURE")).toBe(
      "Closure and closure",
    );
  });

  it("앞 20자·뒤 60자만 남기고 잘린 쪽에 …를 붙인다", () => {
    const before = "가".repeat(80);
    const after = "나".repeat(80);
    const result = makeSnippet(`${before}키워드${after}`, "키워드");
    expect(result).toBe(`…${"가".repeat(20)}키워드${"나".repeat(60)}…`);
  });

  it("글 앞에서 일치하면 앞에는 …를 붙이지 않는다", () => {
    const result = makeSnippet(`키워드${"나".repeat(80)}`, "키워드");
    expect(result).toBe(`키워드${"나".repeat(60)}…`);
  });

  it("앞 문맥이 단어 중간에서 잘리면 다음 공백 뒤부터 보여 준다", () => {
    // 20자 앞은 "Readonly를"의 중간이라 다음 공백 뒤로 옮긴다.
    const text = "Partial과 Readonly를 직접 구현해 봤다. 매핑된 타입";
    expect(makeSnippet(text, "매핑")).toBe("…직접 구현해 봤다. 매핑된 타입");
  });

  it("앞 문맥에 공백이 없으면 글자 단위로 자른다", () => {
    const result = makeSnippet(`${"가".repeat(30)}키워드`, "키워드");
    expect(result).toBe(`…${"가".repeat(20)}키워드`);
  });

  it("줄바꿈과 연속 공백을 한 칸으로 합친다", () => {
    expect(makeSnippet("첫 줄\n\n  둘째   줄 키워드", "키워드")).toBe(
      "첫 줄 둘째 줄 키워드",
    );
  });

  it("%·_ 같은 글자도 그대로 찾는다", () => {
    expect(makeSnippet("할인 50% 적용", "50%")).toBe("할인 50% 적용");
  });
});

describe("splitByQuery", () => {
  it("일치 부분을 대소문자 무시로 나눈다", () => {
    expect(splitByQuery("Closure와 closure", "closure")).toEqual([
      { text: "Closure", match: true },
      { text: "와 ", match: false },
      { text: "closure", match: true },
    ]);
  });

  it("검색어가 비었거나 없으면 통째로 돌려준다", () => {
    expect(splitByQuery("글", "")).toEqual([{ text: "글", match: false }]);
    expect(splitByQuery("글", "x")).toEqual([{ text: "글", match: false }]);
  });
});
