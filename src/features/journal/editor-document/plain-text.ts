import type { EditorBlock, EditorDocument } from "./schema";

/**
 * 본문 검색용 일반 텍스트(journals.content_text, TECH_SPEC §3.2).
 * 한 블록 안의 글자 조각(굵게·링크 등)은 구분자 없이 이어 붙여 "**굵게**글자"가 "굵게글자"로 남게 하고,
 * 블록(하위 블록 포함, 문서 순서대로 깊이 우선)은 줄바꿈으로 나눈다. 빈 블록과 구분선은 건너뛴다.
 */
function blockLines(block: EditorBlock): string[] {
  const own =
    block.type === "divider"
      ? ""
      : block.content
          .map((item) =>
            item.type === "text"
              ? item.text
              : item.content.map((part) => part.text).join(""),
          )
          .join("");
  return [...(own === "" ? [] : [own]), ...block.children.flatMap(blockLines)];
}

export function toPlainText(doc: EditorDocument): string {
  return doc.blocks.flatMap(blockLines).join("\n");
}
