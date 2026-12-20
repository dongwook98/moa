import { describe, expect, it } from "vitest";

import { toPlainText } from "./plain-text";
import type { EditorBlock, EditorDocument, EditorText } from "./schema";

const run = (value: string, styles: EditorText["styles"] = {}): EditorText => ({
  type: "text",
  text: value,
  styles,
});

const paragraph = (
  id: string,
  content: Extract<EditorBlock, { type: "paragraph" }>["content"],
  children: EditorBlock[] = [],
): EditorBlock => ({ id, type: "paragraph", props: {}, content, children });

const doc = (blocks: EditorBlock[]): EditorDocument => ({
  type: "doc",
  version: 1,
  blocks,
});

describe("toPlainText", () => {
  it("빈 문서는 빈 문자열", () => {
    expect(toPlainText(doc([]))).toBe("");
  });

  it("한 블록 안의 글자 조각은 구분자 없이 이어 붙인다", () => {
    const result = toPlainText(
      doc([paragraph("a", [run("굵게", { bold: true }), run("글자")])]),
    );
    expect(result).toBe("굵게글자");
  });

  it("링크 글자를 포함한다", () => {
    const result = toPlainText(
      doc([
        paragraph("a", [
          run("참고: "),
          {
            type: "link",
            href: "https://example.com",
            content: [run("공식 "), run("문서", { bold: true })],
          },
          run("."),
        ]),
      ]),
    );
    expect(result).toBe("참고: 공식 문서.");
  });

  it("블록은 줄바꿈으로, 하위 블록은 문서 순서대로 깊이 우선으로 잇는다", () => {
    const result = toPlainText(
      doc([
        paragraph(
          "a",
          [run("상위")],
          [paragraph("b", [run("자식")], [paragraph("c", [run("손자")])])],
        ),
        paragraph("d", [run("다음")]),
      ]),
    );
    expect(result).toBe("상위\n자식\n손자\n다음");
  });

  it("코드 블록 글자를 포함하고 구분선은 아무것도 더하지 않는다", () => {
    const result = toPlainText(
      doc([
        {
          id: "a",
          type: "codeBlock",
          props: { language: "ts" },
          content: [run("const a = 1;\nconst b = 2;")],
          children: [],
        },
        { id: "b", type: "divider", props: {}, children: [] },
        paragraph("c", [run("끝")]),
      ]),
    );
    expect(result).toBe("const a = 1;\nconst b = 2;\n끝");
  });

  it("빈 블록은 건너뛰어 빈 줄이 쌓이지 않는다", () => {
    const result = toPlainText(
      doc([
        paragraph("a", []),
        paragraph("b", [run("")]),
        paragraph("c", [run("글")]),
      ]),
    );
    expect(result).toBe("글");
  });
});
