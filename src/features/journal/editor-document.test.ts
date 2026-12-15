import { describe, expect, it } from "vitest";

import { documentToText, textToDocument } from "./editor-document";

describe("임시 본문 어댑터(TASK-004에서 BlockNote로 바꾼다)", () => {
  it("줄마다 문단 블록을 만들고 다시 글로 되돌린다", () => {
    const text = "첫 줄\n\n셋째 줄";
    const doc = textToDocument(text);
    expect(doc.type).toBe("doc");
    expect(doc.version).toBe(1);
    expect(doc.blocks.map((block) => block.type)).toEqual([
      "paragraph",
      "paragraph",
      "paragraph",
    ]);
    expect(documentToText(doc)).toBe(text);
  });

  it("빈 글은 블록이 없는 문서", () => {
    expect(textToDocument("").blocks).toEqual([]);
    expect(textToDocument("  \n ").blocks).toEqual([]);
  });

  it("문단이 아닌 블록도 글자만 모아 보여 준다", () => {
    expect(
      documentToText({
        type: "doc",
        version: 1,
        blocks: [
          {
            id: "h",
            type: "heading",
            content: [
              { type: "text", text: "제목" },
              { type: "text", text: " 이어짐" },
            ],
          },
          { id: "d", type: "divider" },
        ],
      }),
    ).toBe("제목 이어짐\n");
  });
});
