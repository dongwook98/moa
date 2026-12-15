import { describe, expect, it } from "vitest";

import {
  MAX_NESTING_DEPTH,
  editorDocumentSchema,
  isSafeHref,
  type EditorBlock,
} from "./schema";

const text = (value: string) => ({ type: "text", text: value, styles: {} });

const doc = (...blocks: unknown[]) => ({ type: "doc", version: 1, blocks });

const parse = (value: unknown) => editorDocumentSchema.safeParse(value);

describe("editorDocumentSchema", () => {
  it("빈 문서를 받는다", () => {
    expect(parse(doc()).success).toBe(true);
  });

  it("MVP 블록을 모두 받는다", () => {
    const result = parse(
      doc(
        { id: "1", type: "paragraph", props: {}, content: [text("문단")] },
        { id: "2", type: "heading", props: { level: 3 }, content: [] },
        { id: "3", type: "bulletListItem", props: {}, content: [text("a")] },
        {
          id: "4",
          type: "numberedListItem",
          props: { start: 3 },
          content: [text("b")],
        },
        {
          id: "5",
          type: "checkListItem",
          props: { checked: true },
          content: [text("c")],
        },
        { id: "6", type: "quote", props: {}, content: [text("인용")] },
        {
          id: "7",
          type: "codeBlock",
          props: { language: "typescript" },
          content: [text("const a = 1;")],
        },
        { id: "8", type: "divider", props: {} },
      ),
    );
    expect(result.success).toBe(true);
  });

  it("props·children이 없으면 빈 값으로 채운다", () => {
    const result = parse(
      doc({ id: "1", type: "paragraph", content: [text("문단")] }),
    );
    expect(result.success && result.data.blocks[0]).toEqual({
      id: "1",
      type: "paragraph",
      props: {},
      content: [text("문단")],
      children: [],
    });
  });

  it("styles가 없는 글자는 서식 없음으로 채운다", () => {
    const result = parse(
      doc({
        id: "1",
        type: "paragraph",
        content: [{ type: "text", text: "글" }],
      }),
    );
    expect(result.success && result.data.blocks[0]).toMatchObject({
      content: [text("글")],
    });
  });

  it("직렬화 크기가 1MB를 넘으면 거부한다", () => {
    // 한글은 UTF-8로 3바이트다. 문자 수가 아니라 바이트 수로 잰다.
    const large = doc({
      id: "1",
      type: "paragraph",
      content: [text("가".repeat(350_000))],
    });
    expect(parse(large).error?.issues).toEqual([
      expect.objectContaining({ message: "본문이 너무 길어요." }),
    ]);
  });

  it("서식과 http(s)·mailto 링크를 받는다", () => {
    const result = parse(
      doc({
        id: "1",
        type: "paragraph",
        content: [
          {
            type: "text",
            text: "굵게",
            styles: { bold: true, italic: true, code: true },
          },
          {
            type: "link",
            href: "https://example.com/a?b=1",
            content: [text("링크")],
          },
          { type: "link", href: "mailto:me@example.com", content: [] },
        ],
      }),
    );
    expect(result.success).toBe(true);
  });

  it.each([
    ["허용하지 않은 블록", { id: "1", type: "image", props: {} }],
    ["제목 4단계", { id: "1", type: "heading", props: { level: 4 } }],
    [
      "모르는 props",
      { id: "1", type: "paragraph", props: { textColor: "red" }, content: [] },
    ],
    [
      "글자색 스타일",
      {
        id: "1",
        type: "paragraph",
        content: [{ type: "text", text: "a", styles: { textColor: "red" } }],
      },
    ],
    [
      "javascript: 링크",
      {
        id: "1",
        type: "paragraph",
        content: [{ type: "link", href: "javascript:alert(1)", content: [] }],
      },
    ],
    [
      "모르는 인라인 타입",
      {
        id: "1",
        type: "paragraph",
        content: [{ type: "mention", text: "a", styles: {} }],
      },
    ],
    [
      "구분선의 내용",
      { id: "1", type: "divider", props: {}, content: [text("a")] },
    ],
    [
      "코드 블록의 서식",
      {
        id: "1",
        type: "codeBlock",
        props: { language: "ts" },
        content: [{ type: "text", text: "a", styles: { bold: true } }],
      },
    ],
    ["id 없음", { type: "paragraph", content: [] }],
  ])("%s는 거부한다", (_, block) => {
    expect(parse(doc(block)).success).toBe(false);
  });

  it.each([
    ["버전 2", { type: "doc", version: 2, blocks: [] }],
    ["blocks 없음", { type: "doc", version: 1 }],
    ["문서가 아님", "본문"],
    ["null", null],
  ])("%s 문서는 거부한다", (_, value) => {
    expect(parse(value).success).toBe(false);
  });

  it("오류는 내부 구조를 드러내지 않는 한 문장으로 낸다", () => {
    const result = parse(doc({ id: "1", type: "image" }));
    expect(result.error?.issues).toEqual([
      expect.objectContaining({
        path: [],
        message: "본문 형식이 올바르지 않아요.",
      }),
    ]);
  });

  it(`중첩은 ${MAX_NESTING_DEPTH}단계까지 받는다`, () => {
    const nest = (depth: number): EditorBlock => ({
      id: `b${depth}`,
      type: "bulletListItem",
      props: {},
      content: [],
      children: depth === 0 ? [] : [nest(depth - 1)],
    });
    expect(parse(doc(nest(MAX_NESTING_DEPTH))).success).toBe(true);
    expect(parse(doc(nest(MAX_NESTING_DEPTH + 1))).success).toBe(false);
  });
});

describe("isSafeHref", () => {
  it.each([
    "https://example.com",
    "http://localhost:3000/a",
    "mailto:me@example.com",
  ])("%s 허용", (href) => {
    expect(isSafeHref(href)).toBe(true);
  });

  it.each([
    "javascript:alert(1)",
    " JavaScript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "vbscript:msgbox",
    "/relative",
    "example.com",
    "",
  ])("%s 거부", (href) => {
    expect(isSafeHref(href)).toBe(false);
  });
});
