import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { DocumentView } from "./document-view";

const render = (content: unknown) =>
  renderToStaticMarkup(createElement(DocumentView, { content }));

const text = (value: string, styles = {}) => ({
  type: "text",
  text: value,
  styles,
});

const doc = (...blocks: unknown[]) => ({ type: "doc", version: 1, blocks });

const block = (type: string, extra: object = {}) => ({
  id: crypto.randomUUID(),
  type,
  props: {},
  content: [],
  children: [],
  ...extra,
});

describe("DocumentView", () => {
  it("블록을 의미에 맞는 태그로 그린다", () => {
    const html = render(
      doc(
        block("heading", { props: { level: 1 }, content: [text("제목")] }),
        block("paragraph", { content: [text("문단")] }),
        block("quote", { content: [text("인용")] }),
        block("codeBlock", {
          props: { language: "ts" },
          content: [text("const a = 1;")],
        }),
        { id: "d", type: "divider", props: {}, children: [] },
      ),
    );
    expect(html).toContain(">제목</h2>");
    expect(html).toContain(">문단</p>");
    expect(html).toContain(">인용</blockquote>");
    expect(html).toContain("<code>const a = 1;</code>");
    expect(html).toContain("<hr");
  });

  it("이어지는 목록 항목을 하나의 목록으로 묶고 하위 항목을 중첩한다", () => {
    const html = render(
      doc(
        block("bulletListItem", {
          content: [text("a")],
          children: [block("bulletListItem", { content: [text("a-1")] })],
        }),
        block("bulletListItem", { content: [text("b")] }),
        block("numberedListItem", {
          props: { start: 3 },
          content: [text("셋")],
        }),
        block("checkListItem", {
          props: { checked: true },
          content: [text("끝낸 일")],
        }),
      ),
    );
    expect(html.match(/<ul/g)).toHaveLength(3);
    expect(html).toMatch(/<li[^>]*>.*a.*<ul[^>]*><li[^>]*>.*a-1/);
    expect(html).toContain('<ol start="3"');
    // 읽기 전용 체크 표시. 끝낸 일은 에디터처럼 취소선으로 보인다.
    expect(html).toMatch(/role="checkbox"[^>]*aria-checked="true"/);
    expect(html).toMatch(
      /<span class="[^"]*line-through[^"]*">끝낸 일<\/span>/,
    );
  });

  it("서식과 링크를 그린다", () => {
    const html = render(
      doc(
        block("paragraph", {
          content: [
            text("굵게", { bold: true, italic: true }),
            {
              type: "link",
              href: "https://example.com",
              content: [text("링크")],
            },
          ],
        }),
      ),
    );
    expect(html).toContain("<strong><em>굵게</em></strong>");
    expect(html).toMatch(
      /<a href="https:\/\/example.com"[^>]*rel="noopener noreferrer nofollow"[^>]*>링크<\/a>/,
    );
  });

  it("본문의 HTML은 글자로만 보인다", () => {
    const html = render(
      doc(
        block("paragraph", {
          content: [text('<script>alert(1)</script><img src=x onerror="a">')],
        }),
      ),
    );
    expect(html).not.toContain("<script");
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;script&gt;");
  });

  it.each([
    [
      "javascript: 링크",
      doc(
        block("paragraph", {
          content: [{ type: "link", href: "javascript:alert(1)", content: [] }],
        }),
      ),
    ],
    ["허용하지 않은 블록", doc(block("image", { props: { url: "x" } }))],
    ["형식이 틀린 문서", { blocks: "x" }],
  ])("%s는 그리지 않고 안내를 보여 준다", (_, content) => {
    const html = render(content);
    expect(html).not.toContain("javascript:");
    expect(html).not.toContain("<img");
    expect(html).toContain("본문을 표시할 수 없어요.");
  });

  it("빈 문서는 본문이 없다고 알린다", () => {
    expect(render(doc())).toContain("본문이 없어요.");
  });
});
