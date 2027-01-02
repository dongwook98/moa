import type {
  JournalEditorBlock,
  JournalEditorPartialBlock,
} from "../editor/editor-schema";
import {
  EDITOR_DOCUMENT_VERSION,
  EDITOR_STYLES,
  editorDocumentSchema,
  isSafeHref,
  type EditorBlock,
  type EditorDocument,
  type EditorInline,
  type EditorStyles,
  type EditorText,
  type HeadingLevel,
} from "./schema";

/**
 * BlockNote 블록 ↔ 저장 문서 변환(TECH_SPEC §4). 저장 문서는 BlockNote 블록의 부분집합이라
 * 여는 쪽은 그대로 넘기고, 저장하는 쪽에서 쓰지 않는 props·스타일과 위험한 링크를 걸러 낸다.
 */

type EditorTextInput = {
  text: string;
  styles: Partial<Record<string, unknown>>;
};
type EditorInlineInput =
  | ({ type: "text" } & EditorTextInput)
  | { type: "link"; href: string; content: EditorTextInput[] };

function fromText(item: EditorTextInput): EditorText {
  const styles: EditorStyles = {};
  for (const style of EDITOR_STYLES) {
    if (item.styles[style] === true) styles[style] = true;
  }
  return { type: "text", text: item.text, styles };
}

function fromInline(content: EditorInlineInput[]): EditorInline[] {
  return content.flatMap((item): EditorInline[] => {
    if (item.type === "text") return [fromText(item)];
    const texts = item.content.map(fromText);
    return isSafeHref(item.href)
      ? [{ type: "link", href: item.href, content: texts }]
      : texts;
  });
}

function fromBlock(block: JournalEditorBlock): EditorBlock {
  const base = { id: block.id, children: block.children.map(fromBlock) };
  switch (block.type) {
    case "paragraph":
    case "bulletListItem":
    case "quote":
      return {
        ...base,
        type: block.type,
        props: {},
        content: fromInline(block.content),
      };
    case "heading":
      return {
        ...base,
        type: "heading",
        props: { level: Math.min(block.props.level, 3) as HeadingLevel },
        content: fromInline(block.content),
      };
    case "numberedListItem":
      return {
        ...base,
        type: "numberedListItem",
        props:
          block.props.start !== undefined && block.props.start > 1
            ? { start: block.props.start }
            : {},
        content: fromInline(block.content),
      };
    case "checkListItem":
      return {
        ...base,
        type: "checkListItem",
        props: { checked: block.props.checked },
        content: fromInline(block.content),
      };
    case "codeBlock":
      return {
        ...base,
        type: "codeBlock",
        props: { language: block.props.language },
        content: block.content.map((item) => ({
          type: "text",
          text: item.text,
          styles: {},
        })),
      };
    case "divider":
      return { ...base, type: "divider", props: {} };
  }
}

function isEmptyParagraph(block: EditorBlock): boolean {
  return (
    block.type === "paragraph" &&
    block.content.length === 0 &&
    block.children.length === 0
  );
}

/** 에디터 내용을 저장 문서로. BlockNote가 끝에 두는 빈 문단은 잘라 내 빈 에디터는 빈 문서가 된다. */
export function fromEditorBlocks(
  blocks: readonly JournalEditorBlock[],
): EditorDocument {
  const converted = blocks.map(fromBlock);
  while (converted.length > 0 && isEmptyParagraph(converted.at(-1)!)) {
    converted.pop();
  }
  return { type: "doc", version: EDITOR_DOCUMENT_VERSION, blocks: converted };
}

/** 저장 문서를 에디터 초기 내용으로. 빈 문서는 undefined(에디터 기본 빈 문단). */
export function toEditorBlocks(
  doc: EditorDocument,
): JournalEditorPartialBlock[] | undefined {
  return doc.blocks.length === 0 ? undefined : doc.blocks.map(toBlock);
}

function toBlock(block: EditorBlock): JournalEditorPartialBlock {
  const children = block.children.map(toBlock);
  // 블록 종류마다 좁혀야 BlockNote 블록 타입과 맞는지 확인된다.
  switch (block.type) {
    case "paragraph":
      return { ...block, children };
    case "heading":
      return { ...block, children };
    case "bulletListItem":
      return { ...block, children };
    case "numberedListItem":
      return { ...block, children };
    case "checkListItem":
      return { ...block, children };
    case "quote":
      return { ...block, children };
    case "codeBlock":
      return {
        ...block,
        content: block.content.map((item) => item.text).join(""),
        children,
      };
    case "divider":
      return { ...block, children };
  }
}

/** DB에서 읽은 값을 저장 문서로. 형식이 틀리거나 모르는 버전이면 null. */
export function parseEditorDocument(value: unknown): EditorDocument | null {
  const result = editorDocumentSchema.safeParse(value);
  return result.success ? result.data : null;
}

function blockText(block: EditorBlock): string[] {
  const own =
    block.type === "divider"
      ? []
      : [
          block.content
            .map((item) =>
              item.type === "text"
                ? item.text
                : item.content.map((part) => part.text).join(""),
            )
            .join(""),
        ];
  return [...own, ...block.children.flatMap(blockText)];
}

/** 블록마다 한 줄로 글자만 모은다(충돌 시 "내 내용 복사"용). */
export function documentToPlainText(doc: EditorDocument): string {
  return doc.blocks.flatMap(blockText).join("\n");
}

/**
 * 미저장 변경 비교용 문자열. 형식이 틀려 열지 못한 본문(null)은 빈 문자열.
 * DB(jsonb)는 키 순서를 바꾸지만 parseEditorDocument가 스키마 순서로 다시 만들고, 그 순서가
 * fromEditorBlocks와 같아서 문자열로 비교할 수 있다(테스트로 지킨다).
 */
export function documentKey(doc: EditorDocument | null): string {
  return doc ? JSON.stringify(doc) : "";
}
