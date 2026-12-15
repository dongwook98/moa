import { BlockNoteEditor } from "@blocknote/core";
import { describe, expect, it } from "vitest";

import {
  journalEditorSchema,
  type JournalEditorPartialBlock,
} from "../editor/editor-schema";
import {
  documentKey,
  documentToPlainText,
  fromEditorBlocks,
  parseEditorDocument,
  toEditorBlocks,
} from "./adapter";
import type { EditorDocument } from "./schema";

/** 에디터에 넣었다가 그대로 꺼낸 블록. 화면 없이 실제 BlockNote 스키마로 만든다. */
function openInEditor(initialContent?: JournalEditorPartialBlock[]) {
  return BlockNoteEditor.create({ schema: journalEditorSchema, initialContent })
    .document;
}

const text = (value: string) => ({
  type: "text" as const,
  text: value,
  styles: {},
});

const sample: EditorDocument = {
  type: "doc",
  version: 1,
  blocks: [
    {
      id: "h",
      type: "heading",
      props: { level: 2 },
      content: [text("오늘 배운 내용")],
      children: [],
    },
    {
      id: "p",
      type: "paragraph",
      props: {},
      content: [
        { type: "text", text: "클로저", styles: { bold: true } },
        text("의 "),
        {
          type: "link",
          href: "https://developer.mozilla.org/",
          content: [text("MDN")],
        },
      ],
      children: [],
    },
    {
      id: "b",
      type: "bulletListItem",
      props: {},
      content: [text("상위")],
      children: [
        {
          id: "b2",
          type: "checkListItem",
          props: { checked: true },
          content: [text("하위 할 일")],
          children: [],
        },
      ],
    },
    {
      id: "n",
      type: "numberedListItem",
      props: { start: 3 },
      content: [text("셋째")],
      children: [],
    },
    {
      id: "q",
      type: "quote",
      props: {},
      content: [text("인용")],
      children: [],
    },
    {
      id: "c",
      type: "codeBlock",
      props: { language: "typescript" },
      content: [text("const a = 1;\nconst b = 2;")],
      children: [],
    },
    { id: "d", type: "divider", props: {}, children: [] },
    { id: "e", type: "paragraph", props: {}, content: [], children: [] },
    {
      id: "last",
      type: "paragraph",
      props: {},
      content: [text("끝")],
      children: [],
    },
  ],
};

describe("toEditorBlocks · fromEditorBlocks", () => {
  it("저장 문서를 에디터로 열었다가 다시 저장해도 구조가 같다", () => {
    expect(fromEditorBlocks(openInEditor(toEditorBlocks(sample)))).toEqual(
      sample,
    );
  });

  it("빈 문서는 에디터 기본 내용(빈 문단 하나)으로 연다", () => {
    expect(toEditorBlocks({ type: "doc", version: 1, blocks: [] })).toBe(
      undefined,
    );
  });

  it("빈 에디터는 블록이 없는 문서로 저장한다", () => {
    expect(fromEditorBlocks(openInEditor())).toEqual({
      type: "doc",
      version: 1,
      blocks: [],
    });
  });

  it("끝에 남은 빈 문단만 잘라 낸다", () => {
    const blocks = openInEditor([
      { type: "paragraph", content: "" },
      { type: "paragraph", content: "a" },
      { type: "paragraph", content: "" },
      { type: "paragraph", content: "" },
    ]);
    expect(fromEditorBlocks(blocks).blocks).toMatchObject([
      { type: "paragraph", content: [] },
      { type: "paragraph", content: [text("a")] },
    ]);
  });

  it("글자색·배경색·정렬은 저장하지 않는다", () => {
    const [block] = fromEditorBlocks(
      openInEditor([
        {
          type: "heading",
          props: {
            level: 1,
            textColor: "red",
            backgroundColor: "blue",
            textAlignment: "center",
          },
          content: "제목",
        },
      ]),
    ).blocks;
    expect(block.props).toEqual({ level: 1 });
  });

  it("허용하지 않은 주소의 링크는 글자만 남긴다", () => {
    const [block] = fromEditorBlocks(
      openInEditor([
        {
          type: "paragraph",
          content: [
            {
              type: "link",
              href: "javascript:alert(1)",
              content: [{ type: "text", text: "누르기", styles: {} }],
            },
          ],
        },
      ]),
    ).blocks;
    expect(block).toMatchObject({ content: [text("누르기")] });
  });
});

describe("parseEditorDocument", () => {
  it("올바른 문서를 돌려준다", () => {
    expect(parseEditorDocument(sample)).toEqual(sample);
  });

  it.each([
    [
      "허용하지 않은 블록",
      { type: "doc", version: 1, blocks: [{ id: "1", type: "image" }] },
    ],
    ["모르는 버전", { type: "doc", version: 99, blocks: [] }],
    ["문서가 아님", "본문"],
  ])("%s이면 null", (_, value) => {
    expect(parseEditorDocument(value)).toBeNull();
  });
});

describe("documentToPlainText", () => {
  it("블록마다 한 줄로, 하위 블록과 코드까지 글자만 모은다", () => {
    expect(documentToPlainText(sample)).toBe(
      [
        "오늘 배운 내용",
        "클로저의 MDN",
        "상위",
        "하위 할 일",
        "셋째",
        "인용",
        "const a = 1;\nconst b = 2;",
        "",
        "끝",
      ].join("\n"),
    );
  });
});

describe("documentKey", () => {
  it("DB에서 읽어 키 순서가 바뀐 문서도 에디터로 열었다 꺼낸 문서와 같다", () => {
    // jsonb는 키 순서를 다시 정렬한다.
    const reordered = JSON.parse(
      JSON.stringify(sample, (_key, value: unknown) =>
        value && typeof value === "object" && !Array.isArray(value)
          ? Object.fromEntries(Object.entries(value).reverse())
          : value,
      ),
    ) as unknown;
    const loaded = parseEditorDocument(reordered);
    const reopened = fromEditorBlocks(openInEditor(toEditorBlocks(sample)));

    expect(documentKey(loaded)).toBe(documentKey(reopened));
  });

  it("내용이 다르면 다르다", () => {
    const changed = fromEditorBlocks(
      openInEditor([{ type: "paragraph", content: "다른 내용" }]),
    );
    expect(documentKey(changed)).not.toBe(documentKey(sample));
  });

  it("문서가 없으면 빈 문자열", () => {
    expect(documentKey(null)).toBe("");
  });
});
